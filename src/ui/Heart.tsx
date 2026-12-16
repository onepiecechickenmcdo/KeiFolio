'use client'

import { useEffect, useRef, useState } from 'react'
import type React from 'react'
import styles from './Heart.module.css'

// Adapted from the owner's PulseHeart: the heart shrinks to a dot and springs back, the pill beats, the number rolls.
const OUT = 0.4
const DURATION = 560
const DOT = 0.3
const OVERSHOOT = 1.7
const BEAT = 3
const back = (k: number, c: number) => 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2
const swellOf = (t: number) => (t <= 0 ? 0 : t < OUT ? 1 - (1 - t / OUT) ** 3 : 1 - back((t - OUT) / (1 - OUT), OVERSHOOT))
const HEART = 'M12 20.3s-7.6-4.5-9.4-9.1C1.3 7.8 3.5 4.4 7 4.4c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.5 0 5.7 3.4 4.4 6.8-1.8 4.6-9.4 9.1-9.4 9.1Z'

/** A heart visitors tap to show support; the count is shared through /api/likes. */
export default function Heart() {
  const [liked, setLiked] = useState(false)
  const [count, setCount] = useState<number | null>(null)
  const [roll, setRoll] = useState<{ from: number; up: boolean } | null>(null)
  const [burst, setBurst] = useState(0) // bumps on each like: the heart leaps and small hearts float away
  const pill = useRef<HTMLSpanElement>(null)
  const glyph = useRef<SVGPathElement>(null)
  const raf = useRef(0)

  useEffect(() => {
    let live = true
    fetch('/api/likes')
      .then((r) => r.json())
      .then((d: { count: number | null; liked: boolean }) => {
        if (!live) return
        setLiked(d.liked)
        setCount(d.count)
      })
      .catch(() => {})
    return () => {
      live = false
      cancelAnimationFrame(raf.current)
    }
  }, [])

  const pulse = () => {
    cancelAnimationFrame(raf.current)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t0 = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / DURATION)
      const s = swellOf(t)
      glyph.current?.setAttribute('transform', `translate(12 12) scale(${1 - (1 - DOT) * s}) translate(-12 -12)`)
      if (pill.current) pill.current.style.transform = `scale(${1 - (BEAT / 100) * s})`
      if (t < 1) raf.current = requestAnimationFrame(tick)
      else {
        glyph.current?.removeAttribute('transform')
        if (pill.current) pill.current.style.transform = ''
      }
    }
    raf.current = requestAnimationFrame(tick)
  }

  const toggle = () => {
    const next = !liked
    setLiked(next)
    if (count !== null) {
      setRoll({ from: count, up: next })
      setCount(Math.max(0, count + (next ? 1 : -1)))
    }
    pulse()
    if (next) setBurst((b) => b + 1)
    fetch('/api/likes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ liked: next }) })
      .then((r) => r.json())
      .then((d: { count: number | null }) => {
        if (d.count !== null) setCount(d.count)
      })
      .catch(() => {})
  }

  const fmt = (n: number) => new Intl.NumberFormat().format(n)
  return (
    <button
      type="button"
      className={styles.heart}
      data-liked={liked ? 'true' : 'false'}
      aria-pressed={liked}
      aria-label={count === null ? 'Like this portfolio' : `Like this portfolio, ${fmt(count)} likes`}
      onClick={toggle}
    >
      <span ref={pill} className={styles.pill}>
        <svg key={burst} viewBox="0 0 24 24" aria-hidden="true" className={burst ? styles.leap : undefined}>
          <path ref={glyph} d={HEART} />
        </svg>
        {burst > 0 && (
          <span key={`b${burst}`} className={styles.burst} aria-hidden="true">
            {[-2, -1, 0, 1, 2].map((i) => (
              <svg key={i} viewBox="0 0 24 24" style={{ '--dx': `${i * 13}px`, '--r': `${i * 16}deg`, animationDelay: `${(i + 2) * 60}ms` } as React.CSSProperties}>
                <path d={HEART} />
              </svg>
            ))}
          </span>
        )}
        {count !== null && (
          <span className={styles.count} aria-hidden="true">
            {roll ? (
              <span key={`${roll.from}-${count}`} className={styles.roll} data-up={roll.up ? 'true' : 'false'} onAnimationEnd={() => setRoll(null)}>
                <span>{fmt(roll.up ? roll.from : count)}</span>
                <span>{fmt(roll.up ? count : roll.from)}</span>
              </span>
            ) : (
              fmt(count)
            )}
          </span>
        )}
      </span>
      <span className={styles.note} aria-hidden="true">
        {liked ? 'Thank you for the heart.' : 'Leave a heart if you enjoyed this portfolio'}
      </span>
    </button>
  )
}
