'use client'

import { TOOL_NAMES as NAMES } from '@/content/about'
import { SHELL_TOOLS } from '@/content/shells'
import { useUi } from '@/world/core/store'
import PanelShell from './PanelShell'
import styles from './ProjectPanel.module.css'

export default function TechPanel() {
  const { shell } = useUi()
  return (
    <PanelShell active={shell !== null} title={shell ? NAMES[shell] : ''} index="TECH STACK" small>
      <ul className={styles.tools} aria-label="All tools">
        {SHELL_TOOLS.map((t) => (
          <li key={t.id} aria-current={t.id === shell ? 'true' : undefined} className={t.id === shell ? styles.on : undefined}>
            {NAMES[t.id]}
          </li>
        ))}
      </ul>
    </PanelShell>
  )
}
