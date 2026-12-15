'use client'

import { PROJECTS } from '@/content/projects'
import type { ProjectCopy } from '@/content/projects'
import { useUi } from '@/world/core/store'
import PanelShell from './PanelShell'
import Shots from './Shots'
import styles from './ProjectPanel.module.css'

/** Hook, facts, meta or the status pill: shared with the fallback list. */
export function ProjectBody({ p }: { p: ProjectCopy }) {
  if (p.status) {
    return (
      <p className={styles.pill}>
        <span className={styles.dot} />
        IN PROGRESS
      </p>
    )
  }
  return (
    <>
      <p className={styles.hook}>{p.hook}</p>
      <ul className={styles.facts}>
        {p.facts?.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      <dl className={styles.meta}>
        <dt>ROLE</dt>
        <dd>{p.role}</dd>
        <dt>TYPE</dt>
        <dd>{p.type}</dd>
        <dt>STACK</dt>
        <dd>{p.stack}</dd>
      </dl>
    </>
  )
}

export default function ProjectPanel() {
  const { target } = useUi()
  const p = target ? PROJECTS[target] : null
  return (
    <PanelShell
      active={p !== null}
      title={p?.title ?? ''}
      media={p?.shots?.length ? <Shots key={target} shots={p.shots} title={p.title} /> : undefined}
      index={
        p && (
          <>
            <span className="sr-only">Project {Number(p.index.slice(0, 2))} of 5, </span>
            {p.index} · {p.kicker}
          </>
        )
      }
    >
      {p && <ProjectBody p={p} />}
    </PanelShell>
  )
}
