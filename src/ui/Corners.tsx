'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { STRUCTURE_INFO } from '@/content/structures'
import { clock, FROZEN_T, tideAt, windAt } from '@/world/core/clock'
import { useUi } from '@/world/core/store'
import { CYCLE, ferryAt, formatMmSs } from '@/world/core/timetable'
import type { StructureId } from '@/world/core/types'
import styles from './Corners.module.css'

const subscribeTouch = (fn: () => void) => {
  const mq = window.matchMedia('(hover: none)')
  mq.addEventListener('change', fn)
  return () => mq.removeEventListener('change', fn)
}
const useTouch = () => useSyncExternalStore(subscribeTouch, () => window.matchMedia('(hover: none)').matches, () => false)

function readout(t: number): string {
  const f = ferryAt(t)
  const ferry = f.boarding ? 'NOW BOARDING' : `NEXT FERRY ${formatMmSs(f.nextDepartureIn)}`
  return `TIDE ${tideAt(t).toFixed(2)} M · WIND ${Math.round(windAt(t).knots)} KN NE · ${ferry}`
}

// keys the island listens to, by the cap that lights up for them
const KEYMAP: Record<string, string> = {
  w: 'w', arrowup: 'w', a: 'a', arrowleft: 'a', s: 's', arrowdown: 's', d: 'd', arrowright: 'd',
  q: 'q', e: 'e', '+': '+', '=': '+', '-': '-', _: '-', r: 'r', escape: 'esc',
}

/** Lights a keycap while its key is held, so visitors learn the controls by trying them. */
function useHeldKeys(): Set<string> {
  const [held, setHeld] = useState<Set<string>>(() => new Set())
  useEffect(() => {
    const set = (e: KeyboardEvent, on: boolean) => {
      const cap = KEYMAP[e.key.toLowerCase()]
      if (!cap) return
      setHeld((h) => {
        if (h.has(cap) === on) return h
        const n = new Set(h)
        if (on) n.add(cap)
        else n.delete(cap)
        return n
      })
    }
    const down = (e: KeyboardEvent) => set(e, true)
    const up = (e: KeyboardEvent) => set(e, false)
    const clear = () => setHeld(new Set())
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
    }
  }, [])
  return held
}

function Keys({ held, inspecting }: { held: Set<string>; inspecting: boolean }) {
  const cap = (k: string, label = k.toUpperCase()) => (
    <kbd className={styles.key} data-on={held.has(k) ? 'true' : 'false'}>
      {label}
    </kbd>
  )
  return (
    <div className={styles.keys}>
      <div className={styles.grp}>
        <svg className={styles.mouse} viewBox="0 0 22 30" aria-hidden="true">
          <rect x="1.5" y="1.5" width="19" height="27" rx="9.5" />
          <path d="M11 1.5v9M1.5 10.5h19" />
          <path className={styles.click} d="M2.2 10A9 9 0 0 1 10.4 2.2V10z" />
        </svg>
        <small>{inspecting ? 'DRAG · TILT' : 'DRAG · TURN'}</small>
      </div>
      <div className={styles.grp}>
        <div className={styles.wasd}>
          {cap('w')}
          {cap('a')}
          {cap('s')}
          {cap('d')}
        </div>
        <small>MOVE</small>
      </div>
      {inspecting ? (
        <div className={styles.grp}>
          <div className={styles.pair}>{cap('esc', 'ESC')}</div>
          <small>BACK</small>
        </div>
      ) : (
        <>
          <div className={styles.grp}>
            <div className={styles.pair}>
              {cap('q')}
              {cap('e')}
            </div>
            <small>ROTATE</small>
          </div>
          <div className={styles.grp}>
            <div className={styles.pair}>
              {cap('-', '−')}
              {cap('+')}
            </div>
            <small>ZOOM</small>
          </div>
          <div className={styles.grp}>
            <div className={styles.pair}>{cap('r')}</div>
            <small>RESET</small>
          </div>
        </>
      )}
    </div>
  )
}

function Readout({ t }: { t: number }) {
  const f = ferryAt(t)
  return (
    <p aria-hidden="true">
      TIDE <b className={styles.tide}>{tideAt(t).toFixed(2)} m</b>
      <span className={styles.gap} />
      WIND <b className={styles.wind}>{Math.round(windAt(t).knots)} kn NE</b>
      {/* the wind blows from the north-east: the arrow turns with the island, like the compass needle */}
      <svg className={styles.arrow} viewBox="0 0 14 14">
        <path d="M7 2v10m0 0-3-3m3 3 3-3" />
      </svg>
      <span className={styles.gap} />
      {f.boarding ? (
        <b className={`${styles.ferry} ${styles.boarding}`}>NOW BOARDING</b>
      ) : (
        <>
          NEXT FERRY <b className={styles.ferry}>{formatMmSs(f.nextDepartureIn)}</b>
          <svg className={styles.ring} viewBox="0 0 14 14">
            <circle cx="7" cy="7" r="5.5" />
            <circle cx="7" cy="7" r="5.5" style={{ strokeDashoffset: 34.6 * (f.nextDepartureIn / CYCLE) }} />
          </svg>
        </>
      )}
    </p>
  )
}

export default function Corners() {
  const { phase, hover, layout, reducedMotion } = useUi()
  const touch = useTouch()
  const held = useHeldKeys()
  const [t, setT] = useState(clock.t)
  useEffect(() => {
    if (reducedMotion) return
    const id = setInterval(() => setT(clock.t), 1000)
    return () => clearInterval(id)
  }, [reducedMotion])

  const verb = touch ? 'TAP' : 'CLICK'
  const inspecting = phase !== 'idle'
  const h: string | null = hover
  const hovered = h === 'girl' ? { label: 'ABOUT ME' } : h === 'bottle' ? { label: 'MESSAGE IN A BOTTLE' } : h !== null && !h.startsWith('shell:') ? STRUCTURE_INFO[h as StructureId] : null
  const hint = inspecting
    ? touch
      ? 'DRAG TO TILT · SWIPE DOWN TO CLOSE'
      : 'DRAG TO TILT · WASD TO MOVE · ESC TO GO BACK'
    : hovered
      ? `${hovered.label} · ${verb} TO LOOK CLOSER`
      : touch
        ? 'TAP A BUILDING TO SEE ITS PROJECT · DRAG TO TURN · PINCH TO ZOOM'
        : `DRAG TO TURN · WASD TO MOVE · ${verb} A BUILDING`

  return (
    <div className={styles.corners} data-layout={layout}>
      {touch || layout === 'phone' ? (
        <>
          <p className={styles.hint} hidden={layout === 'phone' && inspecting}>
            {touch && !inspecting && !hovered ? (
              <>
                TAP A BUILDING TO SEE ITS PROJECT
                <br />
                DRAG TO TURN · PINCH TO ZOOM
              </>
            ) : (
              hint
            )}
          </p>
          {layout === 'phone' && !inspecting && (
            // the compass does this on wider screens; phones have no room for it
            <button type="button" className={styles.resetIsland} onClick={() => window.dispatchEvent(new Event('island:reset-world'))}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" />
              </svg>
              Reset
            </button>
          )}
        </>
      ) : (
        <div className={styles.hintDesk}>
          {/* the hovered building's name rides above the keys */}
          <p className={styles.over} data-show={hovered && !inspecting ? 'true' : 'false'}>
            {hovered ? `${hovered.label} · ${verb} TO LOOK CLOSER` : ''}
          </p>
          <Keys held={held} inspecting={inspecting} />
          <p className="sr-only">{hint}</p>
        </div>
      )}
      <div className={styles.readout}>
        <p className="sr-only">{readout(reducedMotion ? FROZEN_T : t)}</p>
        <Readout t={reducedMotion ? FROZEN_T : t} />
        <button
          type="button"
          className={styles.compass}
          onClick={() => window.dispatchEvent(new Event('island:reset-world'))}
          aria-label="Compass. Reset the view"
          title="Reset the view"
          hidden={inspecting}
        >
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <circle cx="24" cy="24" r="22.5" className={styles.dial} />
            <g className={styles.needle}>
              <path d="M24 7 L28 24 L20 24 Z" className={styles.north} />
              <path d="M24 41 L20 24 L28 24 Z" className={styles.south} />
              <text x="24" y="6.2" textAnchor="middle">
                N
              </text>
            </g>
            <circle cx="24" cy="24" r="1.6" className={styles.hub} />
          </svg>
        </button>
      </div>
    </div>
  )
}

