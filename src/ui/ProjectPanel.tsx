'use client'

import type React from 'react'
import { toolFor } from '@/content/about'
import { PROJECTS } from '@/content/projects'
import { ORDER } from '@/content/structures'
import type { StructureId } from '@/world/core/types'
import type { ProjectCopy } from '@/content/projects'
import { useEffect, useRef } from 'react'
import { store, useUi } from '@/world/core/store'
import Icon from './Icon'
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
        <dt>
          <Icon name="role" />
          ROLE
        </dt>
        <dd>{p.team ? `${p.role} · ${p.team}` : p.role}</dd>
        <dt>
          <Icon name="type" />
          TYPE
        </dt>
        <dd>{p.type}</dd>
        <dt>
          <Icon name="stack" />
          STACK
        </dt>
        <dd>
          <ul className={styles.tags}>
            {p.stack?.split(' · ').map((name) => {
              const t = toolFor(name)
              return (
                <li key={name} className={styles.chip} style={t ? ({ '--c': `#${t.hex}` } as React.CSSProperties) : undefined}>
                  {t ? (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d={t.path} />
                    </svg>
                  ) : (
                    <Icon name="tool" className={styles.noLogo} />
                  )}
                  {name}
                </li>
              )
            })}
          </ul>
        </dd>
      </dl>
    </>
  )
}

export default function ProjectPanel() {
  const { target, phase } = useUi()
  const p = target ? PROJECTS[target] : null
  // a sideways swipe closes this project and, once the island is back, opens its neighbour
  const next = useRef<StructureId | null>(null)
  useEffect(() => {
    if (phase !== 'idle' || !next.current) return
    const id = next.current
    next.current = null
    store.requestOpen(id)
  }, [phase])
  const swipe = (dir: 1 | -1) => {
    if (!target) return
    next.current = ORDER[(ORDER.indexOf(target) + dir + ORDER.length) % ORDER.length]
    store.requestClose()
  }
  return (
    <PanelShell
      active={p !== null}
      title={p?.title ?? ''}
      tone={target ?? undefined}
      onSwipe={swipe}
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
