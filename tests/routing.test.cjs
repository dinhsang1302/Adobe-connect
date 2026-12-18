'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const route = require('../adobe-photo-retouch/scripts/route.cjs')
const cli = path.resolve(__dirname, '../adobe-photo-retouch/scripts/adobe.cjs')
const terra = 'gpt-6.1-terra'
const sol = 'gpt-6.2-sol'
const legacy = 'gpt-6.1-sol'
const astra = 'gpt-6.3-astra'
const models = [astra, legacy, sol, terra].join(',')

test('CLI keeps the coordinator and reuses the review worker after retouching', () => {
  const tasks = ['review', 'raw', 'retouch', 'review']
  const result = JSON.parse(execFileSync(process.execPath, [cli, 'route', ...tasks, '--models', models]))
  assert.equal(result.coordinator, 'current')
  assert.equal(result.maxConcurrentAdobeJobs, 1)
  const { plan } = result
  assert.deepEqual(plan.map(s => s.task), tasks)
  assert.deepEqual(plan.map(s => s.model), [terra, terra, sol, terra])
  assert.deepEqual(plan.map(s => s.reasoning_effort), ['medium', 'medium', 'high', 'medium'])
  assert.ok(plan.every(s => s.executor === 'subagent' && s.fork_turns === 'none' && s.worker))
  assert.equal(plan[0].worker, plan[1].worker)
  assert.equal(plan[0].worker, plan[3].worker)
  assert.notEqual(plan[0].worker, plan[2].worker)
})

test('script and retouch use distinct effort levels unless economy was requested', () => {
  const args = ['script', 'retouch', '--models', models]
  const standard = route(args).plan
  assert.deepEqual(standard.map(s => [s.model, s.reasoning_effort]), [[sol, 'medium'], [sol, 'high']])
  assert.notEqual(standard[0].worker, standard[1].worker)
  const economical = route([...args, '--economy']).plan
  assert.ok(economical.every(s => s.model === sol && s.reasoning_effort === 'medium'))
  assert.equal(economical[0].worker, economical[1].worker)
})

test('fallback is restricted to the models provided and never selects Astra by cost escalation', () => {
  for (const list of [sol, legacy, legacy + ',' + sol, terra, astra, 'none', 'unknown']) {
    const { plan } = route(['raw', 'retouch', 'script', '--models', list])
    const allowed = list.split(',')
    const fallback = [sol, legacy].find(m => allowed.includes(m))
    const expected = [list === terra ? terra : fallback, fallback, fallback]
    assert.deepEqual(plan.map(s => s.model), expected)
    for (const item of plan) {
      if (!item.model) assert.equal(item.executor, 'current')
      else assert.ok(allowed.includes(item.model))
    }
  }
})

test('Astra worker is opt-in, rescue only, and must be available', () => {
  assert.equal(route(['rescue', '--models', models]).plan[0].executor, 'current')
  const { plan } = route(['script', 'rescue', '--models', models, '--allow-astra'])
  assert.deepEqual(plan.map(s => s.model), [sol, astra])
  assert.equal(plan[1].reasoning_effort, 'high')
  assert.equal(route(['rescue', '--models', sol, '--allow-astra']).plan[0].executor, 'current')
})

test('invalid or conflicting requests fail instead of guessing', () => {
  for (const args of [
    [], ['review'], ['review', '--models'], ['wrong-task', '--models', models],
    ['raw', '--models', 'none,' + sol], ['raw', '--models', sol, '--models', terra],
    ['script', '--models', sol, '--economy', '--allow-astra']
  ]) assert.throws(() => route(args))
})
