export type Layout = 'desk' | 'phone'
export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** One function decides desk vs phone. */
export function layoutFor(w: number, h: number): Layout {
  return w < 1100 || h < 600 ? 'phone' : 'desk'
}

/** Old fixed left panel box (PLAN §2 item 39). Superseded by leftPanelBox(w, h) since the owner enlarged the panel. */
export const LEFT_PANEL_BOX: Box = { x: 32, y: 36, w: 340, h: 330 }

/** Desk left panel block in CSS px at viewport w x h (matches LeftPanel.module.css, measured, plus a little slack). */
export function leftPanelBox(w: number, h: number): Box {
  const x = w < 1280 ? 24 : 32
  const y = Math.max(36, Math.round(0.21 * h))
  return { x, y, w: Math.min(400, Math.max(336, Math.round(0.21 * w))), h: Math.round(0.38 * h + 130) }
}

export const STRIP_H = 64

export const PANEL = {
  desk: { right: 32, top: 96, width: 380, maxHeight: 'calc(100vh - 168px)', bottomReserve: 168 },
  phone: { maxHeightVh: 46, maxHeight: '46vh' }, // the sheet's resting ('peek') height; ProjectPanel.module.css matches it
} as const

/** Free area (px) a structure is fitted into while inspected. C contains the projected bounds, height capped at 0.48 h. */
export function inspectBox(w: number, h: number, layout: Layout): Box {
  if (layout === 'desk') {
    const lp = leftPanelBox(w, h)
    const x = Math.max(396, lp.x + lp.w + 24)
    const y = 96
    return { x, y, w: w - 436 - x, h: h - 72 - y }
  }
  return { x: 16, y: 76, w: w - 32, h: (1 - PANEL.phone.maxHeightVh / 100) * h - 76 - 8 }
}

/** Rects the inspect box must avoid. */
export function panelRects(w: number, h: number, layout: Layout): Box[] {
  if (layout === 'desk') {
    const p = PANEL.desk
    return [leftPanelBox(w, h), { x: w - p.right - p.width, y: p.top, w: p.width, h: h - p.bottomReserve }]
  }
  return [{ x: 0, y: 0, w, h: STRIP_H }, { x: 0, y: h * (1 - PANEL.phone.maxHeightVh / 100), w, h: h * (PANEL.phone.maxHeightVh / 100) }]
}
