'use client'

import type React from 'react'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import { store, useUi } from '@/world/core/store'
import styles from './ProjectPanel.module.css'

const OPEN_TO_FOCUS_MS = 420 // panel starts at 380 ms, focus lands at 800 ms

/** Shared dialog: focus, announce, history, focus trap, swipe-down sheet. Used by project and tech-stack panels. */
/** `tone` names a project colour from globals.css (--p-stall...); without one the panel uses the orange accent. */
export default function PanelShell({ active, title, index, small, media, tone, children }: { active: boolean; title: string; index: ReactNode; small?: boolean; media?: ReactNode; tone?: string; children: ReactNode }) {
  const { phase, layout, reducedMotion } = useUi()
  const shown = active && (phase === 'open' || phase === 'closing')
  const closing = phase === 'closing'
  const p = shown ? title : null
  const dialog = useRef<HTMLDivElement>(null)
  const h2 = useRef<HTMLHeadingElement>(null)
  const pushed = useRef(false)
  const [announce, setAnnounce] = useState('')
  const open = phase === 'open'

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

  // phone sheet: swipe down past 25% of its height or faster than 0.5 px/ms
  const drag = useRef<{ y0: number; y: number; t: number; v: number } | null>(null)
  const move = (dy: number) => {
    if (dialog.current) dialog.current.style.transform = dy > 0 ? `translateY(${dy}px)` : ''
  }
  const down = (e: PointerEvent) => {
    if (layout === 'phone') drag.current = { y0: e.clientY, y: e.clientY, t: e.timeStamp, v: 0 }
  }
  const moveP = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    d.v = (e.clientY - d.y) / Math.max(1, e.timeStamp - d.t)
    d.y = e.clientY
    d.t = e.timeStamp
    move(e.clientY - d.y0)
  }
  const up = (e: PointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const dy = e.clientY - d.y0
    const h = dialog.current?.offsetHeight ?? 1
    move(0)
    if (dy > 0.25 * h || d.v > 0.5) store.requestClose()
  }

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
          style={tone ? ({ '--p': `var(--p-${tone})`, '--pi': `var(--p-${tone}-ink)` } as React.CSSProperties) : undefined}
          inert={closing}
          onPointerDown={down}
          onPointerMove={moveP}
          onPointerUp={up}
          onPointerCancel={() => {
            drag.current = null
            move(0)
          }}
        >
          <span className={styles.band} aria-hidden="true" />
          <span className={styles.grabber} aria-hidden="true" />
          <div className={styles.top}>
            <span className={styles.index}>{index}</span>
            <button type="button" className={styles.back} onClick={() => store.requestClose()}>
              {layout === 'desk' && <kbd className={styles.key}>ESC</kbd>}
              BACK
            </button>
          </div>
          {media}
          <h2 id="panel-title" ref={h2} tabIndex={-1} className={styles.title}>
            {p}
          </h2>
          {children}
        </div>
      )}
    </>
  )
}
