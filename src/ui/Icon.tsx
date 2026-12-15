import styles from './Icon.module.css'

// The island's line icons: one 1.6 px stroke with round ends, drawn to match the outlines. Brand logos stay real logos.
const PATHS = {
  role: 'M12 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7M5 20c.8-4 3.6-6 7-6s6.2 2 7 6',
  type: 'M3.5 12.5 11 5h8v8l-7.5 7.5zM15.5 8.5h.01',
  stack: 'm12 3 9 4.5-9 4.5-9-4.5zM3 12l9 4.5 9-4.5M3 16.5 12 21l9-4.5',
  who: 'M12 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7M5 20c.8-4 3.6-6 7-6s6.2 2 7 6',
  now: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17M12 7v5l3 2',
  looking: 'M11 4.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13M20 20l-4.4-4.4',
  mail: 'M4 5.5h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1M3.5 7l8.5 6.5L20.5 7',
  card: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1M7 10v5M7 8h.01M11 15v-3a2 2 0 0 1 4 0v3M11 10.5V15',
  download: 'M6 3h8l4 4v14H6zM14 3v4h4M12 10v7m-3-3 3 3 3-3',
  tool: 'M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5zM5 5l3 3',
} as const

export type IconName = keyof typeof PATHS

/** A decorative line icon at the text size (hidden from screen readers: the label next to it says the same). */
export default function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`${styles.icon} ${className ?? ''}`}>
      <path d={PATHS[name]} />
    </svg>
  )
}
