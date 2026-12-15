import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PROJECTS, SUMMIT } from './projects.ts'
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
  assert.equal(PROJECTS.ferry.role, 'Built solo, API to map')
  assert.equal(PROJECTS.ferry.stack, 'Node.js · Express · Leaflet · OpenStreetMap · vanilla JS')
  assert.equal(PROJECTS.lifeguard.facts?.length, 2)
  assert.equal(PROJECTS.lifeguard.role, 'Map and navigation')
  assert.equal(PROJECTS.stall.facts?.length, 4)
  assert.equal(PROJECTS.stall.stack, 'C# · xUnit')
  assert.equal(PROJECTS.weather.facts?.length, 5)
  assert.equal(PROJECTS.weather.facts?.[0], 'Placed 20th of 233 teams in the Bifrost track of the Global AI Hackathon.')
  assert.equal(PROJECTS.weather.role, 'Agents and tests, team of 3')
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

test('summit copy is exact and clean', () => {
  assert.equal(SUMMIT.tagline, 'I build AI that shows its work: checked claims, honest sources, tests that fail loudly.')
  assert.equal(SUMMIT.about, 'Aspiring AI/ML engineer. Computer Science at the Polytechnic University of the Philippines, currently working on a medical-AI project.')
  assert.doesNotMatch(JSON.stringify(SUMMIT), /—|https?:|backend|passionate|innovative|cutting-edge|seamless|robust|leverage|journey|explore/i)
})
