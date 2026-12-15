'use client'

import { SUMMIT } from '@/content/projects'
import { GIRL_INFO } from '@/content/structures'
import { useUi } from '@/world/core/store'
import PanelShell from './PanelShell'
import styles from './ProjectPanel.module.css'

export default function GirlPanel() {
  const { figure } = useUi()
  return (
    <PanelShell active={figure === 'girl'} title={GIRL_INFO.name} index={GIRL_INFO.index}>
      <p className={styles.hook}>{SUMMIT.tagline}</p>
      <p className={styles.about}>{SUMMIT.about}</p>
      <a className={styles.button} href="/Krystelle-Eledia-Resume.pdf" download>
        Download résumé
      </a>
    </PanelShell>
  )
}
