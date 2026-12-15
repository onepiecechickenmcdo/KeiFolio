'use client'

import { useUi } from '@/world/core/store'
import Links from './Links'
import PanelShell from './PanelShell'
import styles from './ProjectPanel.module.css'

/** The message in the bottle: how to reach her. */
export default function ContactPanel() {
  const { figure } = useUi()
  return (
    <PanelShell active={figure === 'bottle'} title="Say hello" index="07 · CONTACT" small>
      <p className={styles.hook}>Open to internships for summer 2027. Leave a message and I will write back.</p>
      <Links />
    </PanelShell>
  )
}
