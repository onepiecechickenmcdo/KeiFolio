'use client'

import type React from 'react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { GIRL_INFO, ORDER, SCENE_ARIA, SHELL_GROUP_ARIA, STRUCTURE_INFO } from '@/content/structures'
import { SHELL_TOOLS } from '@/content/shells'
import { bus } from '@/world/engine/bus'
import { leftPanelBox } from '@/world/core/layout'
import { store, useUi } from '@/world/core/store'
import type { TargetId } from '@/world/core/types'
import styles from './StructureMirror.module.css'

const EDGE = 12 // tag stays this far inside the viewport
const NUDGE_MS = 9000 // idle time before the project tags pulse
const GAP = 12 // tag sits this far above the shell

const noop = () => () => {}

/** Keyboard and screen-reader mirror of the 3D scene: transparent buttons over each projected structure. */
export default function StructureMirror() {
  const { solo, failed, phase, hover, layout } = useUi()
  const boxes = useRef(new Map<string, HTMLElement>())
  const tagRef = useRef<HTMLDivElement>(null)
  const pTags = useRef(new Map<string, HTMLElement>())
  // rendered into <body> so it follows the left panel in DOM and Tab order (page.tsx puts the world first)
  const host = useSyncExternalStore(noop, () => document.body, () => null)
  const [rove, setRove] = useState(0)
  const [tagLabel, setTagLabel] = useState('')
  const [turned, setTurned] = useState(false)
  // phone close-up: show the round reset only after the model has been turned or pinched
  useEffect(() => {
    if (phase !== 'open' || layout !== 'phone') return
    const canvas = document.querySelector('canvas')
    const on = () => setTurned(true)
    canvas?.addEventListener('touchmove', on, { passive: true })
    return () => {
      canvas?.removeEventListener('touchmove', on)
      setTurned(false)
    }
  }, [phase, layout])
  const hoverRef = useRef<string | null>(null)

  const place = useCallback(() => {
    if (!bus.project) return
    boxes.current.forEach((el, id) => {
      const r = bus.project?.(id as TargetId)
      if (!r) return
      el.style.transform = `translate(${r.x}px, ${r.y}px)`
      el.style.width = `${Math.max(r.w, 1)}px`
      el.style.height = `${Math.max(r.h, 1)}px`
    })
    const desk = store.get().layout !== 'phone'
    const STEM = 24 // at least 20 px of stem above the anchor dot
    const placed: { el: HTMLElement; id: string; x: number; y: number; w: number; h: number; ax: number; ay: number; shown: boolean }[] = []
    pTags.current.forEach((el, id) => {
      const r = bus.project?.(id as TargetId)
      if (!r) return
      const w = el.offsetWidth
      const h = el.offsetHeight
      const ax = r.ax ?? r.x + r.w / 2
      const ay = r.ay ?? r.y
      const x = Math.min(Math.max(ax - w / 2, EDGE), window.innerWidth - EDGE - w)
      const B = leftPanelBox(window.innerWidth, window.innerHeight) // hidden under the intro panel
      const y = ay - STEM - h
      const under = desk && x < B.x + B.w && x + w > B.x && y < B.y + B.h && y + h > B.y
      el.dataset.under = under || r.hidden ? 'true' : 'false' // hidden by the left panel or by terrain
      el.dataset.hover = hoverRef.current === id ? 'true' : 'false'
      placed.push({ el, id, x, y, w, h, ax, ay, shown: !(under || r.hidden) })
    })
    // simple de-overlap: lowest tag stays, a tag that collides with an already placed one moves up
    placed.sort((a, b) => b.y - a.y)
    for (let i = 1; i < placed.length; i++) {
      const a = placed[i]
      if (!a.shown) continue
      for (let k = 0; k < 4; k++) {
        const hit = placed.slice(0, i).find((b) => b.shown && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h + 2 && a.y + a.h + 2 > b.y)
        if (!hit) break
        a.y = hit.y - a.h - 4
      }
    }
    for (const t of placed) {
      t.el.style.transform = `translate(${t.x}px, ${Math.max(t.y, EDGE)}px)`
      t.el.style.setProperty('--stem-x', `${t.ax - t.x}px`)
      t.el.style.setProperty('--stem-h', `${Math.max(0, t.ay - (Math.max(t.y, EDGE) + t.h))}px`)
    }
    const tag = tagRef.current
    const id = hoverRef.current
    const r = id && id.startsWith('shell:') ? bus.project(id as TargetId) : null
    if (tag && r) {
      const x = r.x + r.w / 2
      const y = r.y + r.h / 2
      const left = Math.min(Math.max(x - tag.offsetWidth / 2, EDGE), window.innerWidth - EDGE - tag.offsetWidth)
      const top = Math.max(y - GAP - tag.offsetHeight, EDGE)
      tag.style.transform = `translate(${left}px, ${top}px)`
    }
  }, [])

  useEffect(() => {
    bus.listeners.add(place)
    place()
    return () => {
      bus.listeners.delete(place)
    }
  }, [place, solo, failed, host])

  // After a while with no touch, click or key on the island, the project tags pulse one after another as a hint
  const [nudge, setNudge] = useState(false)
  useEffect(() => {
    if (phase !== 'idle') return
    let t = setTimeout(() => setNudge(true), NUDGE_MS)
    const poke = () => {
      setNudge(false)
      clearTimeout(t)
      t = setTimeout(() => setNudge(true), NUDGE_MS)
    }
    const evs = ['pointerdown', 'keydown', 'wheel'] as const
    evs.forEach((e) => window.addEventListener(e, poke, { passive: true }))
    return () => {
      clearTimeout(t)
      setNudge(false)
      evs.forEach((e) => window.removeEventListener(e, poke))
    }
  }, [phase])

  // Focus comes back to a building's button after its panel closes; once the mouse moves, let it go so only the
  // building under the pointer is lit, not that one too.
  useEffect(() => {
    const drop = () => {
      const el = document.activeElement
      if (el instanceof HTMLElement && el.dataset.mirror) el.blur()
    }
    window.addEventListener('pointermove', drop, { passive: true })
    return () => window.removeEventListener('pointermove', drop)
  }, [])

  const shellId = hover && hover.startsWith('shell:') ? hover.slice(6) : null
  const label = SHELL_TOOLS.find((t) => t.id === shellId)?.label
  if (label && label !== tagLabel) setTagLabel(label) // keeps the text while the tag fades out
  useLayoutEffect(() => {
    hoverRef.current = hover
    place()
  }, [hover, place, tagLabel])

  if (solo || failed || !host) return null

  const setBox = (id: string) => (el: HTMLElement | null) => {
    if (el) boxes.current.set(id, el)
    else boxes.current.delete(id)
  }
  const focusHover = (id: TargetId) => {
    if (store.get().phase === 'idle') store.set({ hover: id })
  }
  const blurHover = (id: TargetId) => {
    if (store.get().hover === id) store.set({ hover: null })
  }
  const onShellKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const n = SHELL_TOOLS.length
    let next = -1
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (rove + 1) % n
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (rove + n - 1) % n
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = n - 1
    if (next < 0) return
    e.preventDefault()
    setRove(next)
    boxes.current.get(`shell:${SHELL_TOOLS[next].id}`)?.focus()
  }

  return createPortal(
    <>
      <p className="sr-only">{SCENE_ARIA}</p>
      <nav aria-label="Projects on the island" inert={phase !== 'idle'}>
        {ORDER.map((id) => (
          <button
            key={id}
            ref={setBox(id)}
            type="button"
            data-mirror={id}
            className={styles.box}
            aria-label={STRUCTURE_INFO[id].aria}
            onClick={() => store.requestOpen(id)}
            onFocus={() => focusHover(id)}
            onBlur={() => blurHover(id)}
          />
        ))}
        {(['girl', 'bottle'] as const).map((id) => (
        <button
          ref={setBox(id)}
          type="button"
          key={id}
          data-mirror={id}
          className={styles.box}
          aria-label={id === 'girl' ? GIRL_INFO.aria : 'A message in a bottle on the beach. Open contact links.'}
          onClick={() => store.requestOpenFigure(id)}
          onFocus={() => focusHover(id as TargetId)}
          onBlur={() => blurHover(id as TargetId)}
        />
        ))}
        <div role="group" aria-label={SHELL_GROUP_ARIA} onKeyDown={onShellKey}>
          {SHELL_TOOLS.map((t, i) => {
            const id = `shell:${t.id}` as TargetId
            return (
              <button
                key={t.id}
                ref={setBox(id)}
                type="button"
                data-mirror={id}
                className={`${styles.box} ${styles.shell}`}
                tabIndex={i === rove ? 0 : -1}
                aria-label={`Seashell: ${t.label}`}
                onFocus={() => {
                  setRove(i)
                  focusHover(id)
                }}
                onBlur={() => blurHover(id)}
                onClick={() => store.requestOpenShell(t.id)}
              />
            )
          })}
        </div>
      </nav>
      {ORDER.map((id, i) => (
        <div
          key={id}
          ref={(el) => {
            if (el) pTags.current.set(id, el)
            else pTags.current.delete(id)
          }}
          className={styles.ptag}
          data-show={phase === 'idle' ? 'true' : 'false'}
          data-nudge={nudge ? 'true' : undefined}
          style={{ '--i': i } as React.CSSProperties}
          aria-hidden="true"
        >
          <span className={styles.bob}>
            {String(STRUCTURE_INFO[id].order).padStart(2, '0')} {STRUCTURE_INFO[id].name}
          </span>
        </div>
      ))}
      <div
        ref={(el) => {
          if (el) pTags.current.set('bottle', el)
          else pTags.current.delete('bottle')
        }}
        className={styles.ptag}
        data-show={phase === 'idle' ? 'true' : 'false'}
        aria-hidden="true"
      >
        <span className={styles.bob}>SAY HELLO</span>
      </div>
      {phase === 'open' && layout !== 'phone' && (
        <button type="button" className={styles.reset} onClick={() => window.dispatchEvent(new Event('island:reset-view'))}>
          Reset view <kbd>R</kbd>
        </button>
      )}
      {phase === 'open' && layout === 'phone' && turned && (
        <button
          type="button"
          className={styles.resetRound}
          aria-label="Reset view"
          onClick={() => {
            window.dispatchEvent(new Event('island:reset-view'))
            setTurned(false)
          }}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v4.5H9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
      <div ref={tagRef} className={styles.tag} data-show={shellId ? 'true' : 'false'} aria-hidden="true">
        {tagLabel}
      </div>
    </>,
    host,
  )
}
