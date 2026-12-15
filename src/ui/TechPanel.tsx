'use client'

import { SHELL_TOOLS } from '@/content/shells'
import { useUi } from '@/world/core/store'
import PanelShell from './PanelShell'
import styles from './ProjectPanel.module.css'

/** Display names for the uppercase tags in shells.ts. */
const NAMES: Record<string, string> = {
  python: 'Python',
  typescript: 'TypeScript',
  dotnet: '.NET',
  dart: 'Dart',
  flutter: 'Flutter',
  fastapi: 'FastAPI',
  react: 'React',
  nextjs: 'Next.js',
  threejs: 'Three.js',
  postgresql: 'PostgreSQL',
  pytest: 'pytest',
  git: 'Git',
  githubactions: 'GitHub Actions',
  blender: 'Blender',
}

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
