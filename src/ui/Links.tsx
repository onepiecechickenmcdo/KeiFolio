import { CONTACT, toolFor } from '@/content/about'
import Icon from './Icon'
import type { IconName } from './Icon'
import styles from './ProjectPanel.module.css'

const ICON: Record<string, IconName> = { Email: 'mail', LinkedIn: 'card' }

/** Email, LinkedIn, GitHub and the résumé, each with its icon (GitHub keeps its real logo). */
export default function Links() {
  const gh = toolFor('GitHub')
  return (
    <div className={`${styles.sec} ${styles.links}`}>
      {CONTACT.map((c) => (
        <a key={c.label} href={c.href} target="_blank" rel="noreferrer">
          {c.label === 'GitHub' && gh ? (
            <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.logo}>
              <path d={gh.path} />
            </svg>
          ) : (
            <Icon name={ICON[c.label] ?? 'card'} />
          )}
          {c.label}
        </a>
      ))}
      <a className={styles.cta} href="/Krystelle-Eledia-Resume.pdf" download>
        <Icon name="download" />
        Résumé (PDF)
      </a>
    </div>
  )
}
