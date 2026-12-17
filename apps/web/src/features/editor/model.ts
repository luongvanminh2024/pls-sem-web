// The model being drawn, in the same shape as packages/schemas/model.schema.json (`model` and
// `layout` of a .plsweb file), plus the diagram geometry copied from the prototype's
// renderDiagram (design/prototype-creative/app.js). 🔒 Diagram lock (design/design.md):
// circle radius 44, yellow boxes 70x30, the same offsets for indicators and names.

export type Side = 'left' | 'top' | 'right' | 'bottom'
export type Measurement = 'reflective' | 'formative'

export interface Construct {
  id: string
  name: string
  type: 'first_order' | 'higher_order'
  measurement: Measurement
  indicators?: string[]
  dimensions?: string[]
  hoc_method?: 'two_stage' | 'repeated_indicators'
}
export interface Path {
  id: string
  from: string
  to: string
}
export interface Moderation {
  id: string
  moderator: string
  path: string
  method?: 'two_stage' | 'product_indicator' | 'orthogonal'
}
export interface Point {
  x: number
  y: number
}
export interface ConstructPlace extends Point {
  indicator_side?: Side
  label_offset?: Point
}
export interface Layout {
  constructs: Record<string, ConstructPlace>
  /** A yellow box the user moved: offset from its circle's centre, keyed `<construct>/<column>`. */
  indicators?: Record<string, Point>
}
export interface Doc {
  model: { constructs: Construct[]; paths: Path[]; moderations: Moderation[] }
  layout: Layout
}

export const emptyDoc = (): Doc => ({
  model: { constructs: [], paths: [], moderations: [] },
  layout: { constructs: {} },
})

/** Data type used when columns are dragged from the left list onto the canvas. */
export const COLUMNS_MIME = 'application/x-plsweb-columns'

export const R = 44
export const IW = 70
export const IH = 30

export const indKey = (cid: string, col: string) => `${cid}/${col}`
export const placeOf = (doc: Doc, id: string): ConstructPlace =>
  doc.layout.constructs[id] ?? { x: 0, y: 0 }
export const sideOf = (doc: Doc, id: string): Side => placeOf(doc, id).indicator_side ?? 'left'

/** Centres of a construct's yellow boxes: the user's own spot, or a row/column on its side. */
export function indicatorCentres(doc: Doc, c: Construct): Point[] {
  const { x, y } = placeOf(doc, c.id)
  const side = sideOf(doc, c.id)
  const list = c.indicators ?? []
  const n = list.length
  return list.map((col, i) => {
    const own = doc.layout.indicators?.[indKey(c.id, col)]
    if (own) return { x: x + own.x, y: y + own.y }
    const o = i - (n - 1) / 2
    if (side === 'left') return { x: x - 150, y: y + o * 34 }
    if (side === 'right') return { x: x + 150, y: y + o * 34 }
    if (side === 'top') return { x: x + o * 76, y: y - 108 }
    return { x: x + o * 76, y: y + 108 }
  })
}

/** Where the construct name sits: under the circle (above when the boxes are below). */
export function nameOffset(doc: Doc, id: string): Point {
  const p = placeOf(doc, id)
  if (p.label_offset) return p.label_offset
  return { x: 0, y: sideOf(doc, id) === 'bottom' ? -R - 16 : R + 18 }
}

/** Point on a circle's edge towards (tx, ty). */
export function circEdge(c: Point, t: Point, r = R): Point {
  const dx = t.x - c.x
  const dy = t.y - c.y
  const len = Math.hypot(dx, dy) || 1
  return { x: c.x + (dx / len) * r, y: c.y + (dy / len) * r }
}

/** Point on a yellow box's edge towards (tx, ty). */
export function rectEdge(c: Point, t: Point, w = IW, h = IH): Point {
  const dx = t.x - c.x
  const dy = t.y - c.y
  const s = Math.min(w / 2 / Math.abs(dx || 1e-6), h / 2 / Math.abs(dy || 1e-6))
  return { x: c.x + dx * s, y: c.y + dy * s }
}

/** Visible ends of a structural path (the arrow head stops 2px outside the target circle). */
export function pathEnds(doc: Doc, p: Path): [Point, Point] {
  const a = placeOf(doc, p.from)
  const b = placeOf(doc, p.to)
  return [circEdge(a, b), circEdge(b, a, R + 2)]
}

/** Middle of a path's visible part: where a moderator arrow touches it. */
export function pathMid(doc: Doc, p: Path): Point {
  const [a, b] = pathEnds(doc, p)
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

/** Next free internal id with a prefix (c1, c2… / p1… / m1…). */
export function nextId(prefix: string, taken: Iterable<string>): string {
  const used = new Set(taken)
  let i = 1
  while (used.has(`${prefix}${String(i)}`)) i++
  return `${prefix}${String(i)}`
}

/** Column name -> name of the construct that uses it. */
export function usedColumns(doc: Doc): Map<string, string> {
  const used = new Map<string, string>()
  for (const c of doc.model.constructs) for (const col of c.indicators ?? []) used.set(col, c.name)
  return used
}

export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
