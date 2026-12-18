const fs = require('node:fs/promises')

const RAW_COMPRESSION = Buffer.from([0, 0])
const STAGING_SIZE = 1024 * 1024
const MAX_PSD_BYTES = 2 * 1024 * 1024 * 1024 - 1
const RGB_CHANNELS = [0, 1, 2]
const RGBA_CHANNELS = [-1, 0, 1, 2]

function even(number) {
  return number + (number % 2)
}

function u32(number) {
  const buffer = Buffer.alloc(4)
  buffer.writeUInt32BE(number)
  return buffer
}

function resource(id, data) {
  const header = Buffer.alloc(12)
  header.write('8BIM')
  header.writeUInt16BE(id, 4)
  // Bytes 6–7 hold an empty Pascal string followed by its padding.
  header.writeUInt32BE(data.length, 8)
  return Buffer.concat([header, data, Buffer.alloc(data.length % 2)])
}

function resolutionResource() {
  const resolution = Buffer.alloc(16)
  for (const offset of [0, 8]) {
    resolution.writeUInt32BE(300 * 65536, offset)
    resolution.writeUInt16BE(1, offset + 4) // pixels per inch
    resolution.writeUInt16BE(1, offset + 6) // ruler units in inches
  }
  return resource(1005, resolution)
}

function layerName(name) {
  const fallback = name.normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^\x20-\x7E]/g, '?')
    .slice(0, 255)
  const ascii = Buffer.alloc(Math.ceil((fallback.length + 1) / 4) * 4)
  ascii.writeUInt8(fallback.length)
  ascii.write(fallback, 1, 'ascii')

  const text = Buffer.from(name, 'utf16le').swap16()
  const dataSize = Math.ceil((4 + text.length) / 4) * 4
  const unicode = Buffer.alloc(12 + dataSize)
  unicode.write('8BIMluni')
  unicode.writeUInt32BE(dataSize, 8)
  unicode.writeUInt32BE(name.length, 12)
  text.copy(unicode, 16)

  // Two zero-length blocks preceding the Pascal name are the layer mask
  // data and the layer blending ranges.
  return Buffer.concat([Buffer.alloc(8), ascii, unicode])
}

function layerRecord(layer) {
  const { left, top, width, height, name, channels } = layer
  const channelLength = width * height + RAW_COMPRESSION.length
  const record = Buffer.alloc(34 + channels.length * 6)
  record.writeInt32BE(top, 0)
  record.writeInt32BE(left, 4)
  record.writeInt32BE(top + height, 8)
  record.writeInt32BE(left + width, 12)
  record.writeUInt16BE(channels.length, 16)
  let offset = 18
  for (const id of channels) {
    record.writeInt16BE(id, offset)
    record.writeUInt32BE(channelLength, offset + 2)
    offset += 6
  }
  record.write('8BIMnorm', offset)
  record[offset + 8] = 255
  record[offset + 10] = 8
  const extra = layerName(name)
  record.writeUInt32BE(extra.length, offset + 12)
  return Buffer.concat([record, extra])
}

function validateDimensions(width, height) {
  if (![width, height].every(value => Number.isInteger(value) && value >= 1 && value <= 30000)) {
    throw new RangeError('PSD dimensions must be integers between 1 and 30000.')
  }
}

function validatePixels(data, width, height, channels, label) {
  if (!Buffer.isBuffer(data) || data.length !== width * height * channels) {
    throw new TypeError(label + ' must contain exactly ' + (width * height * channels) + ' bytes.')
  }
}

function fillChannel(target, data, pixel, count, channel, stride) {
  let source = pixel * stride + channel
  for (let i = 0; i < count; i++) {
    target[i] = data[source]
    source += stride
  }
}

async function writeAll(handle, data) {
  let start = 0
  while (start < data.length) {
    const { bytesWritten } = await handle.write(data, start, data.length - start, null)
    if (bytesWritten === 0) throw new Error('Unable to complete PSD write.')
    start += bytesWritten
  }
}

async function writePixels(handle, scratch, data, size, stride, channels, layer) {
  for (const id of channels) {
    if (layer) await writeAll(handle, RAW_COMPRESSION)
    const opaque = id === -1 && stride === 3
    if (opaque) scratch.fill(255)
    const channel = id === -1 ? 3 : id
    for (let start = 0; start < size; start += scratch.length) {
      const count = Math.min(scratch.length, size - start)
      if (!opaque) fillChannel(scratch, data, start, count, channel, stride)
      await writeAll(handle, scratch.subarray(0, count))
    }
  }
}

async function writePSD(filename, width, height, base, layers, merged, icc) {
  validateDimensions(width, height)
  validatePixels(base, width, height, 3, 'Base RGB')
  validatePixels(merged, width, height, 3, 'Merged RGB')
  if (!Array.isArray(layers) || layers.length > 32766) {
    throw new RangeError('PSD requires an array of at most 32766 editable overlay layers.')
  }
  if (!Buffer.isBuffer(icc) || !icc.length) throw new TypeError('An ICC profile Buffer is required.')

  const overlays = Array.from(layers, layer => {
    validateDimensions(layer.width, layer.height)
    validatePixels(layer.data, layer.width, layer.height, 4, 'Layer RGBA')
    const bounds = [layer.left, layer.top, layer.left + layer.width, layer.top + layer.height]
    if (!bounds.every(value => Number.isInteger(value) && value >= -2147483648 && value <= 2147483647)) {
      throw new RangeError('Layer bounds must be signed 32-bit integers.')
    }
    if (typeof layer.name !== 'string' || !layer.name.length) {
      throw new TypeError('Layer name must be a non-empty string.')
    }
    return { ...layer, stride: 4 }
  })
  // Photoshop stores records and pixel data in the same bottom-to-top order.
  const descriptions = [
    { left: 0, top: 0, width, height, data: base, stride: 3, name: 'Ảnh nền' },
    ...overlays
  ].map(layer => ({ ...layer, channels: RGBA_CHANNELS }))

  const records = descriptions.map(layerRecord)
  const layerInfoBytes = descriptions.reduce((sum, layer, index) =>
    sum + records[index].length + layer.channels.length * (layer.width * layer.height + RAW_COMPRESSION.length), 2)
  const paddedLayerInfoBytes = even(layerInfoBytes)
  const resources = Buffer.concat([resolutionResource(), resource(1039, icc)])
  // This includes the 4-byte layer-info length and 4-byte global layer-mask length.
  const layerAndMaskBytes = 4 + paddedLayerInfoBytes + 4
  const fileBytes = 26 + 4 + 4 + resources.length + 4 + layerAndMaskBytes + RAW_COMPRESSION.length + merged.length
  if (fileBytes > MAX_PSD_BYTES) throw new RangeError('The exported image would exceed the PSD 2 GB limit.')

  const header = Buffer.alloc(26)
  header.write('8BPS', 0)
  header.writeUInt16BE(1, 4)
  header.writeUInt16BE(RGB_CHANNELS.length, 12)
  header.writeUInt32BE(height, 14)
  header.writeUInt32BE(width, 18)
  header.writeUInt16BE(8, 22)
  header.writeUInt16BE(3, 24) // RGB color mode

  const count = Buffer.alloc(2)
  count.writeInt16BE(descriptions.length)
  const start = Buffer.concat([
    header,
    u32(0), // color-mode data length
    u32(resources.length),
    resources,
    u32(layerAndMaskBytes),
    u32(paddedLayerInfoBytes),
    count,
    ...records
  ])
  const scratch = Buffer.allocUnsafe(STAGING_SIZE)
  const handle = await fs.open(filename, 'wx')
  try {
    await writeAll(handle, start)
    for (const layer of descriptions) {
      await writePixels(handle, scratch, layer.data, layer.width * layer.height, layer.stride, layer.channels, true)
    }
    const globalMaskLength = Buffer.alloc((paddedLayerInfoBytes - layerInfoBytes) + 4)
    await writeAll(handle, globalMaskLength)
    await writeAll(handle, RAW_COMPRESSION)
    await writePixels(handle, scratch, merged, width * height, 3, RGB_CHANNELS, false)
  } finally {
    await handle.close()
  }
}

module.exports = { writePSD }

