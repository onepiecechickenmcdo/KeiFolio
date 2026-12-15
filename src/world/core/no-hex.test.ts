import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const SRC = fileURLToPath(new URL('../../', import.meta.url))
const ALLOWED = [join('world', 'core', 'palette.ts'), join('app', 'globals.css'), join('content', 'shells.ts')]
const EXT = /\.(ts|tsx|css|mjs|js)$/
const HEX = /#[0-9a-fA-F]{3,8}\b/

test('no colour hex literals outside palette.ts, globals.css and content/shells.ts', () => {
  const hits: string[] = []
  for (const rel of readdirSync(SRC, { recursive: true }) as string[]) {
    if (!EXT.test(rel) || ALLOWED.some((a) => rel.endsWith(a))) continue
    const text = readFileSync(join(SRC, rel), 'utf8')
    text.split('\n').forEach((line, i) => {
      if (HEX.test(line)) hits.push(`${rel.split(sep).join('/')}:${i + 1}: ${line.trim()}`)
    })
  }
  assert.deepEqual(hits, [])
})
