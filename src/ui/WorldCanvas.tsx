'use client'

import { useEffect, useRef } from 'react'
import { createWorld } from '@/world/engine/createWorld'
import StructureMirror from './StructureMirror'

export default function WorldCanvas() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const world = createWorld(ref.current!)
    return () => world.dispose()
  }, [])
  return (
    <>
      <canvas ref={ref} aria-hidden="true" style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', touchAction: 'none', display: 'block' }} />
      <StructureMirror />
    </>
  )
}
