import { useSyncExternalStore } from 'react'
import { layoutFor } from './layout.ts'
import type { Layout } from './layout.ts'
import type { FigureId, ShellId, SoloId, StructureId, TargetId } from './types.ts'

export type Phase = 'idle' | 'opening' | 'open' | 'closing'

export interface UiState {
  ready: boolean // world built and first frame drawn
  progress: number // 0-1 while building
  failed: boolean // no WebGL or a second context loss
  phase: Phase
  target: StructureId | null // structure being inspected
  shell: ShellId | null // tech-stack logo being inspected (owner change); phase is shared with structures
  figure: FigureId | null // the summit figure being inspected (owner addition); phase is shared
  hover: TargetId | null
  layout: Layout
  reducedMotion: boolean
  solo: SoloId | null
}

export type Request = { type: 'open'; id: StructureId } | { type: 'openShell'; id: ShellId } | { type: 'openFigure'; id: FigureId } | { type: 'close' }

export const SOLO_IDS: readonly SoloId[] = ['ferry', 'lifeguard', 'stall', 'weather', 'firstaid', 'shells', 'girl']

/** Validates the ?solo= value; unknown values give null (normal world). */
export function parseSolo(search: string): SoloId | null {
  const v = new URLSearchParams(search).get('solo')
  return SOLO_IDS.find((id) => id === v) ?? null
}

const initial: UiState = {
  ready: false,
  progress: 0,
  failed: false,
  phase: 'idle',
  target: null,
  shell: null,
  figure: null,
  hover: null,
  layout: 'desk',
  reducedMotion: false,
  solo: null,
}

let state: UiState = initial
const listeners = new Set<() => void>()
const requestListeners = new Set<(r: Request) => void>()

function set(p: Partial<UiState>): void {
  state = { ...state, ...p }
  listeners.forEach((fn) => fn())
}

export const store = {
  get: (): UiState => state,
  set,
  subscribe(fn: () => void): () => void {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
  requestOpen(id: StructureId): void {
    requestListeners.forEach((fn) => fn({ type: 'open', id }))
  },
  requestOpenShell(id: ShellId): void {
    requestListeners.forEach((fn) => fn({ type: 'openShell', id }))
  },
  requestOpenFigure(id: FigureId): void {
    requestListeners.forEach((fn) => fn({ type: 'openFigure', id }))
  },
  requestClose(): void {
    requestListeners.forEach((fn) => fn({ type: 'close' }))
  },
  onRequest(fn: (r: Request) => void): () => void {
    requestListeners.add(fn)
    return () => requestListeners.delete(fn)
  },
}

if (typeof window !== 'undefined') {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
  state = {
    ...state,
    layout: layoutFor(window.innerWidth, window.innerHeight),
    reducedMotion: mq.matches,
    solo: parseSolo(window.location.search),
  }
  window.addEventListener('resize', () => {
    const layout = layoutFor(window.innerWidth, window.innerHeight)
    if (layout !== state.layout) set({ layout })
  })
  mq.addEventListener('change', (e) => set({ reducedMotion: e.matches }))
}

export function useUi(): UiState {
  return useSyncExternalStore(store.subscribe, store.get, () => initial)
}
