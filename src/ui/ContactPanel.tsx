'use client'

import { CONTACT } from '@/content/about'
import { useUi } from '@/world/core/store'
import PanelShell from './PanelShell'
import styles from './ProjectPanel.module.css'

/** The message in the bottle: how to reach her. */
export default function ContactPanel() {
  const { figure } = useUi()
  return (
    <PanelShell active={figure === 'bottle'} title="Say hello" index="07 · CONTACT" small>
      <p className={styles.hook}>Open to internships for summer 2027. Leave a message and I will write back.</p>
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
  )
}
