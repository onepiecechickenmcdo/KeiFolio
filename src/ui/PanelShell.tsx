'use client'

import type React from 'react'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import { store, useUi } from '@/world/core/store'
import { PANEL } from '@/world/core/layout'
import styles from './ProjectPanel.module.css'

const OPEN_TO_FOCUS_MS = 420 // panel starts at 380 ms, focus lands at 800 ms

/** Shared dialog: focus, announce, history, focus trap, swipe-down sheet. Used by project and tech-stack panels. */
/** `tone` names a project colour from globals.css (--p-stall...); without one the panel uses the orange accent. */
/** `onSwipe` (projects only): a sideways swipe on the phone sheet asks for the next (1) or previous (-1) one. */
export default function PanelShell({ active, title, index, small, media, tone, onSwipe, children }: { active: boolean; title: string; index: ReactNode; small?: boolean; media?: ReactNode; tone?: string; onSwipe?: (dir: 1 | -1) => void; children: ReactNode }) {
  const { phase, layout, reducedMotion } = useUi()
  const shown = active && (phase === 'open' || phase === 'closing')
  const closing = phase === 'closing'
  const p = shown ? title : null
  const dialog = useRef<HTMLDivElement>(null)
  const h2 = useRef<HTMLHeadingElement>(null)
  const pushed = useRef(false)
  const [announce, setAnnounce] = useState('')
  const open = phase === 'open'
  const phone = layout === 'phone'
  // phone sheet: opens low ('peek': title and first lines, the model keeps the top half); swipe up for 'full'
  // remembered per panel title, so every panel that opens starts at 'peek'
  const [tall, setTall] = useState<string | null>(null)
  useEffect(() => store.subscribe(() => store.get().phase === 'closing' && setTall(null)), []) // reopening starts low again
  const sheet: 'peek' | 'full' = p !== null && tall === p ? 'full' : 'peek'
  const setSheet = (s: 'peek' | 'full' | ((s: 'peek' | 'full') => 'peek' | 'full')) => setTall((typeof s === 'function' ? s(sheet) : s) === 'full' ? p : null)

  // focus, announcement and history entry once the panel is up
  useEffect(() => {
    if (!open || !p) return
    const t = setTimeout(
      () => {
        h2.current?.focus()
        setAnnounce(`${p} opened`)
      },
      reducedMotion ? 0 : OPEN_TO_FOCUS_MS,
    )
    if (!pushed.current) {
      history.pushState({ island: 1 }, '')
      pushed.current = true
    }
    return () => {
      clearTimeout(t)
      setAnnounce('')
    }
  }, [open, p, reducedMotion])

  // a close started elsewhere (Esc, blur click) pops the entry we pushed
  useEffect(() => {
    if (phase === 'closing' && pushed.current) {
      pushed.current = false
      history.back()
    }
  }, [phase])

  useEffect(() => {
    const onPop = () => {
      if (!pushed.current) return
      pushed.current = false
      store.requestClose()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // keep Tab inside the dialog while it is open
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const items = dialog.current?.querySelectorAll<HTMLElement>('button, a[href], [tabindex="0"]')
      if (!items?.length) return
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (!dialog.current?.contains(active) || (e.shiftKey && (active === first || active === h2.current)) || (!e.shiftKey && active === last)) {
        e.preventDefault()
        ;(e.shiftKey ? last : first).focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  // phone sheet gestures: the sheet follows the finger, then slides to the nearest state on release.
  // Up: peek -> full. Down: full -> peek -> closed. Sideways (projects): next or previous.
  const drag = useRef<{ x0: number; y0: number; y: number; t: number; v: number; axis: 'x' | 'y' | null; id: number } | null>(null)
  const follow = (dx: number, dy: number) => {
    const el = dialog.current
    if (!el) return
    el.style.setProperty('--dx', `${dx}px`)
    el.style.setProperty('--dy', `${dy}px`)
  }
  const down = (e: PointerEvent) => {
    if (!phone || closing) return
    // when tall and scrolled, a drag on the text scrolls it; the header still drags the sheet
    const scroller = dialog.current
    const onHead = (e.target as HTMLElement).closest('[data-sheet-head]')
    if (sheet === 'full' && scroller && scroller.scrollTop > 0 && !onHead) return
    drag.current = { x0: e.clientX, y0: e.clientY, y: e.clientY, t: e.timeStamp, v: 0, axis: null, id: e.pointerId }
  }
  const moveP = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x0
    const dy = e.clientY - d.y0
    if (!d.axis) {
      if (Math.hypot(dx, dy) < 8) return
      d.axis = Math.abs(dx) > Math.abs(dy) && onSwipe ? 'x' : 'y'
      if (d.axis === 'y' && sheet === 'full' && dy < 0) {
        drag.current = null // pushing up on the tall sheet scrolls it
        return
      }
      dialog.current?.setPointerCapture(d.id)
      dialog.current?.setAttribute('data-drag', '')
    }
    d.v = (e.clientY - d.y) / Math.max(1, e.timeStamp - d.t)
    d.y = e.clientY
    d.t = e.timeStamp
    if (d.axis === 'x') follow(dx * 0.6, 0)
    else follow(0, sheet === 'full' ? Math.max(0, dy) : dy < 0 ? -Math.min(-dy, peekGap()) : dy)
  }
  const peekGap = () => (dialog.current ? dialog.current.offsetHeight - (window.innerHeight * PANEL.phone.maxHeightVh) / 100 : 0)
  const up = (e: PointerEvent) => {
    const d = drag.current
    drag.current = null
    dialog.current?.removeAttribute('data-drag')
    follow(0, 0)
    if (!d?.axis) return
    const dx = e.clientX - d.x0
    const dy = e.clientY - d.y0
    if (d.axis === 'x') {
      if (Math.abs(dx) > 70) onSwipe?.(dx < 0 ? 1 : -1)
      return
    }
    const flickDown = d.v > 0.45 || dy > 90
    const flickUp = d.v < -0.45 || dy < -60
    if (sheet === 'peek') {
      if (flickUp) setSheet('full')
      else if (flickDown) store.requestClose()
    } else if (flickDown) {
      if (dy > 0.6 * (dialog.current?.offsetHeight ?? 1)) store.requestClose()
      else {
        setSheet('peek')
        dialog.current?.scrollTo({ top: 0 })
      }
    }
  }
  const hintLine = small ? 'Swipe down to go back' : onSwipe ? 'Swipe up for more · down to close · sideways: next' : 'Swipe up for more · down to close'

  return (
    <>
      <div className="sr-only" role="status" aria-live="polite">
        {announce}
      </div>
      {p && (
        <div
          ref={dialog}
          role="dialog"
          aria-modal="true"
          aria-labelledby="panel-title"
          className={`${styles.panel} ${closing ? styles.out : styles.in} ${small ? styles.small : ''}`}
          data-layout={layout}
          data-sheet={phone && !small ? sheet : undefined}
          style={tone ? ({ '--p': `var(--p-${tone})`, '--pi': `var(--p-${tone}-ink)` } as React.CSSProperties) : undefined}
          inert={closing}
          onPointerDown={down}
          onPointerMove={moveP}
          onPointerUp={up}
          onPointerCancel={() => {
            drag.current = null
            dialog.current?.removeAttribute('data-drag')
            follow(0, 0)
          }}
        >
          <span className={styles.band} aria-hidden="true" data-sheet-head />
          <button
            type="button"
            className={styles.grabber}
            data-sheet-head
            aria-label={sheet === 'peek' ? 'Show more' : 'Show less'}
            tabIndex={phone && !small ? 0 : -1}
            onClick={() => setSheet((s) => (s === 'peek' ? 'full' : 'peek'))}
          />
          <div className={styles.top} data-sheet-head>
            <span className={styles.index}>{index}</span>
            <button type="button" className={styles.back} onClick={() => store.requestClose()}>
              {layout === 'desk' && <kbd className={styles.key}>ESC</kbd>}
              BACK
            </button>
          </div>
          {!phone && media}
          <h2 id="panel-title" ref={h2} tabIndex={-1} className={styles.title} data-sheet-head>
            {p}
          </h2>
          {phone && (
            <p className={styles.swipeHint} aria-hidden="true" data-show={sheet === 'peek' || small ? 'true' : 'false'}>
              {hintLine}
            </p>
          )}
          {children}
          {/* on phones the screenshots come after the text: the sheet opens low, on the title */}
          {phone && media}
        </div>
      )}
    </>
  )
}
