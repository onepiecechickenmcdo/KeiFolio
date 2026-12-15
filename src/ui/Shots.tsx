'use client'

import { useRef, useState } from 'react'
import type { Shot } from '@/content/projects'
import styles from './Shots.module.css'

/** 1 to 3 screenshots of a project: arrows, dots, arrow keys and a sideways swipe. */
export default function Shots({ shots, title }: { shots: readonly Shot[]; title: string }) {
  const [i, setI] = useState(0)
  const x0 = useRef<number | null>(null)
  const n = shots.length
  const go = (d: number) => setI((v) => (v + d + n) % n)
  const s = shots[Math.min(i, n - 1)]
  return (
    <div
      className={styles.shots}
      role="group"
      aria-roledescription="carousel"
      aria-label={`${title} screenshots`}
      onKeyDown={(e) => {
        if (n < 2) return
        if (e.key === 'ArrowLeft') go(-1)
        else if (e.key === 'ArrowRight') go(1)
        else return
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      <div
        className={styles.frame}
        onPointerDown={(e) => {
          x0.current = e.clientX
          e.stopPropagation() // a sideways swipe here is not the sheet's swipe-down
        }}
        onPointerUp={(e) => {
          if (x0.current === null) return
          const dx = e.clientX - x0.current
          x0.current = null
          if (n > 1 && Math.abs(dx) > 40) go(dx < 0 ? 1 : -1)
        }}
        onPointerCancel={() => (x0.current = null)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- static files in public/, no loader needed */}
        <img key={s.src} src={s.src} alt={s.alt} draggable={false} />
      </div>
      {n > 1 && (
        <div className={styles.bar}>
          <button type="button" onClick={() => go(-1)} aria-label="Previous screenshot">
            ←
          </button>
          <span className={styles.dots} aria-live="polite">
            <span className="sr-only">
              Screenshot {i + 1} of {n}
            </span>
            {shots.map((_, k) => (
              <i key={k} aria-hidden="true" className={k === i ? styles.on : undefined} />
            ))}
          </span>
          <button type="button" onClick={() => go(1)} aria-label="Next screenshot">
            →
          </button>
        </div>
      )}
    </div>
  )
}
