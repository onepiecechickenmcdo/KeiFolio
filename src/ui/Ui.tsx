'use client'

import { useUi } from '@/world/core/store'
import ContactPanel from './ContactPanel'
import Corners from './Corners'
import Fallback from './Fallback'
import GirlPanel from './GirlPanel'
import LeftPanel from './LeftPanel'
import ProjectPanel from './ProjectPanel'
import TechPanel from './TechPanel'
import styles from './Ui.module.css'

export default function Ui() {
  const { solo, failed, ready, progress } = useUi()
  if (solo) return null
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100)
  return (
    <>
      <LeftPanel />
      <Corners />
      {!ready && !failed && (
        <div className={styles.loading} role="status">
          <span className={styles.label}>LOADING ISLAND {pct}%</span>
          <span className={styles.bar}>
            <span className={styles.fill} style={{ transform: `scaleX(${pct / 100})` }} />
          </span>
        </div>
      )}
      {failed ? <Fallback line="The 3D island needs WebGL. Here are the projects instead." /> : (
        <>
          <ProjectPanel />
          <TechPanel />
          <GirlPanel />
          <ContactPanel />
        </>
      )}
      <noscript>
        <Fallback line="The 3D island needs JavaScript. Here are the projects instead." />
      </noscript>
    </>
  )
}
