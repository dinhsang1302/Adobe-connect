'use strict'

// Pure planning. Only Codex can start a subagent and confirm the assignment.
const terra = 'gpt-6.1-terra'
const sol = ['gpt-6.2-sol', 'gpt-6.1-sol']
const astra = 'gpt-6.3-astra'
const routes = new Map([
  ['review',  { models: [terra, ...sol], effort: 'medium' }],
  ['raw',     { models: [terra, ...sol], effort: 'medium' }],
  ['retouch', { models: sol, effort: 'high' }],
  ['script',  { models: sol, effort: 'medium' }],
  ['rescue',  { models: [astra], effort: 'high' }]
])

module.exports = function route(args) {
  // Keep the requested order, including a second review after retouching.
  const tasks = []
  let available = null
  let allowAstra = false
  let economy = false
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg === '--models') {
      if (available !== null || !args[i + 1] || args[i + 1].startsWith('--')) {
        throw Error('Pass --models once with comma-separated model IDs or "none".')
      }
      const ids = args[++i].split(',').map(id => id.trim())
      if (ids.some(id => !id || routes.has(id) || id.startsWith('--')) ||
          (ids.includes('none') && ids.length > 1)) throw Error('Invalid model list.')
      available = new Set(ids)
    } else if (arg === '--allow-astra') {
      allowAstra = true
    } else if (arg === '--economy') {
      economy = true
    } else if (routes.has(arg)) {
      tasks.push(arg)
    } else {
      throw Error('Unknown routing argument: ' + arg)
    }
  }
  if (!tasks.length || !available || (economy && allowAstra)) {
    throw Error('Usage: route <review|raw|retouch|script|rescue> ... --models <id,id,...|none> [--economy | --allow-astra]')
  }
  const workers = new Map()
  const plan = []
  for (const task of tasks) {
    const { models, effort } = routes.get(task)
    const model = models.find(id => available.has(id))
    if (task === 'rescue' && !allowAstra) {
      plan.push({ task, executor: 'current', reason: 'astra-not-enabled' })
    } else if (!model) {
      plan.push({ task, executor: 'current', reason: 'no-matching-worker' })
    } else {
      const reasoning_effort = economy ? 'medium' : effort
      const key = model + '/' + reasoning_effort
      if (!workers.has(key)) workers.set(key, 'adobe_' + (workers.size + 1))
      plan.push({ task, executor: 'subagent', worker: workers.get(key), model, reasoning_effort, fork_turns: 'none' })
    }
  }
  return { coordinator: 'current', maxConcurrentAdobeJobs: 1, plan }
}
