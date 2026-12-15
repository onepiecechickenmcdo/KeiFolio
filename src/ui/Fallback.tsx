import { PROJECTS } from '@/content/projects'
import { ORDER } from '@/content/structures'
import { ProjectBody } from './ProjectPanel'
import styles from './Fallback.module.css'
import panel from './ProjectPanel.module.css'

/** Plain list of the five projects: no WebGL, or JavaScript off. No hooks, so it renders inside <noscript>. */
export default function Fallback({ line }: { line: string }) {
  return (
    <section className={styles.list} aria-label="Projects">
      <p className={styles.line}>{line}</p>
      {ORDER.map((id) => {
        const p = PROJECTS[id]
        return (
          <article key={id} className={styles.item}>
            <p className={panel.index}>
              {p.index} · {p.kicker}
            </p>
            <h2 className={panel.title}>{p.title}</h2>
            <ProjectBody p={p} />
          </article>
        )
      })}
    </section>
  )
}
