'use client'

import { ABOUT, CONTACT, STACK } from '@/content/about'
import { GIRL_INFO } from '@/content/structures'
import { useUi } from '@/world/core/store'
import PanelShell from './PanelShell'
import styles from './ProjectPanel.module.css'

function Story() {
  return (
    <>
      <section className={styles.sec}>
        <h3 className={styles.lab}>WHO</h3>
        <p>{ABOUT.who}</p>
      </section>
      <section className={styles.sec}>
        <h3 className={styles.lab}>NOW</h3>
        <p>{ABOUT.now}</p>
      </section>
      <section className={styles.sec}>
        <h3 className={styles.lab}>LOOKING FOR</h3>
        <p>{ABOUT.lookingFor}</p>
      </section>
    </>
  )
}

/** About me: the story on the left, the stack and links in the panel on the right, the girl framed between them. */
export default function GirlPanel() {
  const { figure, phase, layout } = useUi()
  const active = figure === 'girl'
  const desk = layout === 'desk'
  const shown = active && (phase === 'open' || phase === 'closing')
  return (
    <>
      {desk && shown && (
        // a visual copy: the dialog holds the same text for screen readers, since aria-modal hides everything outside it
        <div className={`${styles.panel} ${styles.left} ${phase === 'closing' ? styles.outLeft : styles.inLeft}`} aria-hidden="true">
          <p className={styles.index}>{GIRL_INFO.index}</p>
          <Story />
        </div>
      )}
      <PanelShell active={active} title={GIRL_INFO.name} index={GIRL_INFO.index}>
        <p className={styles.hook}>{ABOUT.tagline}</p>
        <div className={desk ? 'sr-only' : undefined}>
          <Story />
        </div>
        <section className={styles.sec}>
          <h3 className={styles.lab}>STACK</h3>
          <dl className={styles.stack}>
            {STACK.map((g) => (
              <div key={g.group}>
                <dt>{g.group}</dt>
                <dd>
                  <ul>
                    {g.tools.map((t) => (
                      <li key={t.id} className={styles.chip} style={{ '--c': `#${t.hex}` } as React.CSSProperties}>
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d={t.path} />
                        </svg>
                        {t.name}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            ))}
          </dl>
        </section>
        <div className={`${styles.sec} ${styles.links}`}>
          {CONTACT.map((c) => (
            <a key={c.label} href={c.href} target="_blank" rel="noreferrer">
              {c.label}
            </a>
          ))}
          <a className={styles.cta} href="/Krystelle-Eledia-Resume.pdf" download>
            Résumé (PDF)
          </a>
        </div>
      </PanelShell>
    </>
  )
}
