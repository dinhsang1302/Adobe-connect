'use strict'

// Codex reads the first non-empty global instructions file. Never touch project rules.
const fs = require('node:fs')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const begin = '<!-- adobe-connect:begin -->'
const end = '<!-- adobe-connect:end -->'
const optOut = '<!-- adobe-connect:off -->'
const template = fs.readFileSync(path.join(__dirname, '../references/photo-requests.md'), 'utf8')
  .replace(/\r\n/g, '\n').trim()

function readFile(file) {
  const stat = fs.lstatSync(file, { throwIfNoEntry: false })
  if (!stat) return null
  if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink !== 1) {
    throw Error('Preserved linked or non-regular instructions file: ' + file)
  }
  const bytes = fs.readFileSync(file)
  const text = bytes.toString('utf8')
  if (text.includes('\0') || !Buffer.from(text).equals(bytes)) {
    throw Error('Preserved non-UTF-8 instructions file: ' + file)
  }
  return text
}

function activeFile(home) {
  if (!path.isAbsolute(home) || fs.lstatSync(home).isSymbolicLink()) {
    throw Error('Expected an absolute, non-linked Codex home')
  }
  const override = path.join(home, 'AGENTS.override.md')
  const priority = readFile(override)
  if (priority && priority.trim()) return { file: override, text: priority }
  const file = path.join(home, 'AGENTS.md')
  return { file, text: readFile(file) }
}

function installChatRules(home) {
  const { file, text } = activeFile(home)
  const original = text ?? ''
  const normalized = original.replace(/\r\n/g, '\n')
  if (normalized.includes(optOut)) return { state: 'opted-out', file }
  if (normalized.includes(begin) || normalized.includes(end)) {
    if (normalized.includes(template) && normalized.split(begin).length === 2 &&
        normalized.split(end).length === 2) return { state: 'present', file }
    throw Error('Preserved a modified or duplicate Adobe connect block in ' + file)
  }
  const newline = original.includes('\r\n') ? '\r\n' : '\n'
  const suffix = (original.trim() ? newline.repeat(2) : '') + template.split('\n').join(newline) + newline
  const backup = text === null ? null : file + '.adobe-' + randomUUID() + '.bak'
  if (backup) fs.writeFileSync(backup, original, { flag: 'wx' })
  const current = activeFile(home)
  if (current.file !== file || current.text !== text) throw Error('Codex instructions changed during installation')
  // Append in place to preserve the user's original bytes, BOM and file permissions.
  fs.appendFileSync(file, suffix, { flag: text === null ? 'wx' : 'a' })
  if (readFile(file) !== original + suffix) throw Error('Check concurrent edits to ' + file)
  return { state: 'added', file, backup }
}

module.exports = installChatRules
