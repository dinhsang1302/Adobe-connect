'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const install = require('../adobe-photo-retouch/scripts/chat-rules.cjs')

function fixture() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'adobe-rules-'))
  return { home, base: path.join(home, 'AGENTS.md'), override: path.join(home, 'AGENTS.override.md') }
}

test('new home gets one rule and reinstall makes no changes', () => {
  const { home, base } = fixture()
  assert.deepEqual(install(home), { state: 'added', file: base, backup: null })
  const bytes = fs.readFileSync(base)
  assert.equal(install(home).state, 'present')
  assert.deepEqual(fs.readFileSync(base), bytes)
  assert.deepEqual(fs.readdirSync(home), ['AGENTS.md'])
})

test('preserves UTF-8 BOM, existing bytes, unrelated rules and CRLF on upgrade', () => {
  const { home, base, override } = fixture()
  const original = Buffer.from('\ufeff# Cài riêng\r\n\r\nGiữ ảnh gốc.')
  fs.writeFileSync(base, original)
  fs.writeFileSync(override, '  \n')
  const { file, backup } = install(home)
  assert.equal(file, base)
  assert.deepEqual(fs.readFileSync(backup), original)
  const complete = fs.readFileSync(base)
  assert.deepEqual(complete.subarray(0, original.length), original)
  assert.doesNotMatch(complete.toString(), /(?<!\r)\n/)
  assert.equal(fs.readFileSync(override, 'utf8'), '  \n')
  assert.equal(install(home).state, 'present')
  assert.deepEqual(fs.readFileSync(base), complete)
})

test('only the effective override gets the rule', () => {
  const { home, base, override } = fixture()
  fs.writeFileSync(base, 'base')
  fs.writeFileSync(override, 'active')
  const { file, backup } = install(home)
  assert.equal(file, override)
  assert.equal(fs.readFileSync(backup, 'utf8'), 'active')
  assert.equal(fs.readFileSync(base, 'utf8'), 'base')
  assert.equal(install(home).state, 'present')
})

test('a local opt-out survives installation', () => {
  const { home, base } = fixture()
  const value = 'Personal rules\n<!-- adobe-connect:off -->'
  fs.writeFileSync(base, value)
  assert.equal(install(home).state, 'opted-out')
  assert.equal(fs.readFileSync(base, 'utf8'), value)
})

test('conflicting, partially edited and non-UTF-8 files remain intact', () => {
  const { home, base } = fixture()
  install(home)
  const rule = fs.readFileSync(base, 'utf8')
  for (const bytes of [Buffer.from(rule + rule), Buffer.from(rule.slice(0, 70)), Buffer.from([0xff, 0xfe, 0x45, 0])]) {
    fs.writeFileSync(base, bytes)
    assert.throws(() => install(home))
    assert.deepEqual(fs.readFileSync(base), bytes)
  }
})

test('refuses to change a file shared via a hard link', () => {
  const { home, base } = fixture()
  const other = path.join(home, 'other')
  fs.writeFileSync(other, 'shared')
  fs.linkSync(other, base)
  assert.throws(() => install(home))
  assert.equal(fs.readFileSync(other, 'utf8'), 'shared')
})
