'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { STRUCTURE_INFO } from '@/content/structures'
import { clock, FROZEN_T, tideAt, windAt } from '@/world/core/clock'
import { useUi } from '@/world/core/store'
import { ferryAt, formatMmSs } from '@/world/core/timetable'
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

export default function Corners() {
  const { phase, hover, layout, reducedMotion } = useUi()
  const touch = useTouch()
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
        ? `DRAG TO TURN · ${verb} A BUILDING`
        : `DRAG TO TURN · WASD TO MOVE · ${verb} A BUILDING`

  return (
    <div className={styles.corners} data-layout={layout}>
      <p className={styles.hint} hidden={layout === 'phone' && inspecting}>
        {hint}
      </p>
      <div className={styles.readout}>
        <p aria-hidden="true">{readout(reducedMotion ? FROZEN_T : t)}</p>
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

