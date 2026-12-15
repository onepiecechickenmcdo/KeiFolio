'use client'

import { ABOUT, EMPHASIS, STACK } from '@/content/about'
import { GIRL_INFO } from '@/content/structures'
import { useUi } from '@/world/core/store'
import Icon from './Icon'
import Links from './Links'
import PanelShell from './PanelShell'
import styles from './ProjectPanel.module.css'

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** `text` with each of `phrases` set in bold, as whole words; EMPHASIS.mark is also highlighted. */
function Emph({ text, phrases }: { text: string; phrases: readonly string[] }) {
  const re = new RegExp(`(?<![\\w-])(${phrases.map(esc).join('|')})(?![\\w-])`)
  return (
    <>
      {text.split(re).map((part, i) =>
        i % 2 === 0 ? (
          part
        ) : part === EMPHASIS.mark ? (
          <mark key={i} className={styles.mark}>
            {part}
          </mark>
        ) : (
          <b key={i} className={styles.bold}>
            {part}
          </b>
        ),
      )}
    </>
  )
}

function Story() {
  return (
    <>
      <section className={styles.sec}>
        <h3 className={styles.head}>
          <Icon name="who" />
          Who I am
        </h3>
        <p>
          <Emph text={ABOUT.who} phrases={EMPHASIS.who} />
        </p>
      </section>
      <section className={styles.sec}>
        <h3 className={styles.head}>
          <Icon name="now" />
          Now
        </h3>
        <p>
          <Emph text={ABOUT.now} phrases={EMPHASIS.now} />
        </p>
      </section>
      <section className={styles.sec}>
        <h3 className={styles.head}>
          <Icon name="looking" />
          Looking for
        </h3>
        <p>
          <Emph text={ABOUT.lookingFor} phrases={EMPHASIS.lookingFor} />
        </p>
      </section>
    </>
  )
}

/** The first thing a recruiter should see. */
function OpenBadge() {
  return (
    <p className={styles.open}>
      <span className={styles.openDot} aria-hidden="true" />
      Open to internships · April to June 2027
    </p>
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
          <span className={styles.band} />
          <p className={styles.index}>{GIRL_INFO.index}</p>
          <br />
          <OpenBadge />
          <Story />
        </div>
      )}
      <PanelShell active={active} title={GIRL_INFO.name} index={GIRL_INFO.index}>
        <p className={styles.hook}>{ABOUT.tagline}</p>
        <div className={desk ? 'sr-only' : undefined}>
          <OpenBadge />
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
        <Links />
      </PanelShell>
    </>
  )
}
