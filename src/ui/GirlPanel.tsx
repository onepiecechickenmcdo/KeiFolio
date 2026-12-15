'use client'

import { ABOUT, EMPHASIS, STACK } from '@/content/about'
import { GIRL_INFO } from '@/content/structures'
import { useUi } from '@/world/core/store'
import Icon from './Icon'
import Links from './Links'
import PanelShell from './PanelShell'
import styles from './ProjectPanel.module.css'

/** `text` with its one emphasised phrase set in bold (or highlighted, for what she is looking for). */
function Emph({ text, phrase, mark }: { text: string; phrase?: string; mark?: boolean }) {
  const i = phrase ? text.indexOf(phrase) : -1
  if (!phrase || i < 0) return <>{text}</>
  const Tag = mark ? 'mark' : 'b'
  return (
    <>
      {text.slice(0, i)}
      <Tag className={mark ? styles.mark : styles.bold}>{phrase}</Tag>
      {text.slice(i + phrase.length)}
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
          <Emph text={ABOUT.who} phrase={EMPHASIS.who} />
        </p>
      </section>
      <section className={styles.sec}>
        <h3 className={styles.head}>
          <Icon name="now" />
          Now
        </h3>
        <p>{ABOUT.now}</p>
      </section>
      <section className={styles.sec}>
        <h3 className={styles.head}>
          <Icon name="looking" />
          Looking for
        </h3>
        <p>
          <Emph text={ABOUT.lookingFor} phrase={EMPHASIS.lookingFor} mark />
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
