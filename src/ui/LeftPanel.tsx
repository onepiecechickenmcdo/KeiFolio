'use client'

import { useEffect, useRef, useState } from 'react'
import { store, useUi } from '@/world/core/store'
import styles from './LeftPanel.module.css'

export default function LeftPanel() {
  const { layout, phase, figure } = useUi()
  const phone = layout === 'phone'
  const [zoomed, setZoomed] = useState(false)
  // the engine sets data-zoomed on <html> once the block has faded out
  useEffect(() => {
    const el = document.documentElement
    const read = () => setZoomed(el.hasAttribute('data-zoomed'))
    read()
    const mo = new MutationObserver(read)
    mo.observe(el, { attributes: true, attributeFilter: ['data-zoomed'] })
    return () => mo.disconnect()
  }, [])
  // focus returns to the résumé button only when this button opened the summit panel
  const button = useRef<HTMLAnchorElement>(null)
  const fromButton = useRef(false)
  const gotFigure = useRef(false)
  useEffect(() => {
    if (phase !== 'idle') {
      if (figure === 'girl') gotFigure.current = true
      return
    }
    if (gotFigure.current && fromButton.current) button.current?.focus()
    gotFigure.current = false
    fromButton.current = false
  }, [phase, figure])
  const hidden = !phone && (zoomed || phase !== 'idle')
  return (
    <section className={styles.left} data-layout={layout} aria-label="About" inert={hidden}>
      <div className={`${styles.inner} ${hidden ? styles.hide : ''}`}>
        <h1 className={styles.name}>
          <span>Krystelle</span> <span>Antonette</span> <span>M. Eledia</span>
        </h1>
        <p className={phone ? 'sr-only' : styles.about}>
          Computer Science student at the Polytechnic University of the Philippines. I build the parts that have to get it right: rules engines, research agents, and the tests behind them. Currently working on a medical-AI project.
        </p>
        <a
          ref={button}
          className={styles.button}
          href="/Krystelle-Eledia-Resume.pdf"
          download
          onClick={() => {
            fromButton.current = true
            store.requestOpenFigure('girl') // the native download still runs
          }}
        >
          Download résumé
        </a>
      </div>
    </section>
  )
}
