import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PROJECTS } from './projects.ts'
import { ABOUT, CONTACT, STACK, toolFor } from './about.ts'
import { ORDER, STRUCTURE_INFO } from './structures.ts'

test('every structure has copy, titles match structures.ts', () => {
  for (const id of ORDER) {
    const p = PROJECTS[id]
    assert.ok(p, id)
    assert.equal(p.title, STRUCTURE_INFO[id].name)
    assert.equal(p.kicker, STRUCTURE_INFO[id].label)
    assert.equal(p.index, `0${STRUCTURE_INFO[id].order} / 05`)
  }
})

test('copy is exactly the plan', () => {
  assert.equal(PROJECTS.ferry.hook, 'When the next Pasig River ferry leaves, and which station is nearest.')
  assert.equal(PROJECTS.ferry.facts?.length, 4)
  assert.equal(PROJECTS.ferry.facts?.[1], 'Finds the next departure and the wait with a binary search over pre-sorted departure minutes (Transform & Conquer, then Decrease & Conquer).')
  assert.equal(PROJECTS.ferry.role, 'API to map')
  assert.equal(PROJECTS.ferry.team, 'Team of 4')
  assert.equal(PROJECTS.ferry.stack, 'Node.js · Express · Leaflet · OpenStreetMap · vanilla JS')
  assert.equal(PROJECTS.lifeguard.facts?.length, 2)
  assert.equal(PROJECTS.lifeguard.role, 'Map and navigation')
  assert.equal(PROJECTS.lifeguard.team, 'Team of 6')
  assert.equal(PROJECTS.stall.facts?.length, 4)
  assert.equal(PROJECTS.stall.stack, 'C# · xUnit')
  assert.equal(PROJECTS.weather.facts?.length, 5)
  assert.equal(PROJECTS.weather.facts?.[0], 'Placed 20th of 233 teams in the Bifrost track of the Global AI Hackathon.')
  assert.equal(PROJECTS.weather.role, 'Agents and tests')
  assert.equal(PROJECTS.weather.team, 'Team of 3')
  assert.equal(PROJECTS.stall.team, 'Team of 5')
  assert.equal(PROJECTS.weather.type, 'Hackathon')
})

test('banned content', () => {
  const text = JSON.stringify(PROJECTS)
  assert.doesNotMatch(text, /—|https?:|backend|passionate|innovative|cutting-edge|seamless|robust|leverage|journey|explore/i)
})

test('medical has only a status', () => {
  const { index, kicker, title, ...rest } = PROJECTS.firstaid
  assert.deepEqual(rest, { status: 'in progress' })
  assert.ok(index && kicker && title)
})

test('about copy is clean and every stack tool has a logo', () => {
  assert.doesNotMatch(JSON.stringify(ABOUT), /—|passionate|innovative|cutting-edge|seamless|robust|leverage|journey/i)
  for (const g of STACK) for (const t of g.tools) assert.ok(t.name && t.path && /^[0-9A-F]{6}$/i.test(t.hex), t.id)
  for (const c of CONTACT) assert.match(c.href, /^(https:|mailto:)/)
})

test('every tool in a project stack shows its logo, except the few that have none', () => {
  const NO_LOGO = new Set(['xUnit', 'Tavily', 'Bifrost'])
  for (const p of Object.values(PROJECTS)) {
    for (const name of p.stack?.split(' · ') ?? []) {
      if (NO_LOGO.has(name)) assert.equal(toolFor(name), null, name)
      else assert.ok(toolFor(name)?.path, `no logo for ${name}`)
    }
  }
})
