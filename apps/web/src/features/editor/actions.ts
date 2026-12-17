// Changes to the drawn model, written as plain functions on a copy of the document (the store's
// `run` keeps the state before each one, so every change can be undone).
import { indKey, nextId, sameName, type Doc, type Point, type Side } from './model'

/** Copy of a record without the keys that match. */
function omit<T>(rec: Record<string, T>, drop: (key: string) => boolean): Record<string, T> {
  return Object.fromEntries(Object.entries(rec).filter(([k]) => !drop(k)))
}

/** Ids a selection uses for yellow boxes and paths. */
export const indSel = (cid: string, col: string) => `ind:${cid}/${col}`
export const pathSel = (pid: string) => `path:${pid}`
export function parseSel(s: string): {
  kind: 'construct' | 'ind' | 'path'
  id: string
  col?: string
} {
  if (s.startsWith('path:')) return { kind: 'path', id: s.slice(5) }
  if (s.startsWith('ind:')) {
    const rest = s.slice(4)
    const i = rest.indexOf('/')
    return { kind: 'ind', id: rest.slice(0, i), col: rest.slice(i + 1) }
  }
  return { kind: 'construct', id: s }
}

/** A name not used by another construct: "<base> 1", "<base> 2"… */
export function freeName(doc: Doc, base: string): string {
  let i = 1
  while (doc.model.constructs.some((c) => sameName(c.name, `${base} ${String(i)}`))) i++
  return `${base} ${String(i)}`
}

/** Adds a construct at a point; returns its id. */
export function addConstruct(doc: Doc, name: string, at: Point, columns: string[]): string {
  const id = nextId(
    'c',
    doc.model.constructs.map((c) => c.id),
  )
  doc.model.constructs.push({
    id,
    name,
    type: 'first_order',
    measurement: 'reflective',
    indicators: columns,
  })
  doc.layout.constructs[id] = { x: Math.round(at.x), y: Math.round(at.y), indicator_side: 'left' }
  return id
}

/** Adds columns to a construct (columns used elsewhere move here). */
export function addIndicators(doc: Doc, cid: string, columns: string[]) {
  for (const c of doc.model.constructs) {
    if (c.id !== cid && c.indicators)
      c.indicators = c.indicators.filter((x) => !columns.includes(x))
  }
  const target = doc.model.constructs.find((c) => c.id === cid)
  if (!target) return
  const list = target.indicators ?? []
  target.indicators = [...list, ...columns.filter((x) => !list.includes(x))]
}

export function removeIndicator(doc: Doc, cid: string, col: string) {
  const c = doc.model.constructs.find((x) => x.id === cid)
  if (c?.indicators) c.indicators = c.indicators.filter((x) => x !== col)
  const key = indKey(cid, col)
  if (doc.layout.indicators) doc.layout.indicators = omit(doc.layout.indicators, (k) => k === key)
}

/** Renames a construct; returns an error key when the name is empty or taken. */
export function renameConstruct(doc: Doc, cid: string, raw: string): 'empty' | 'taken' | null {
  const name = raw.trim()
  if (!name) return 'empty'
  if (doc.model.constructs.some((c) => c.id !== cid && sameName(c.name, name))) return 'taken'
  const c = doc.model.constructs.find((x) => x.id === cid)
  if (c) c.name = name
  return null
}

export function setSide(doc: Doc, cid: string, side: Side) {
  const place = doc.layout.constructs[cid]
  if (place) place.indicator_side = side
  // Boxes the user moved go back to the automatic row (design.md, indicator-node).
  const own = doc.layout.indicators
  if (own) doc.layout.indicators = omit(own, (k) => k.startsWith(`${cid}/`))
}

/** Removes the selected constructs, boxes and paths, and whatever hangs on them. */
export function deleteSelection(doc: Doc, sel: string[]) {
  const m = doc.model
  for (const s of sel) {
    const it = parseSel(s)
    if (it.kind === 'ind' && it.col) removeIndicator(doc, it.id, it.col)
    if (it.kind === 'path') {
      m.paths = m.paths.filter((p) => p.id !== it.id)
    }
    if (it.kind === 'construct') {
      m.constructs = m.constructs.filter((c) => c.id !== it.id)
      m.paths = m.paths.filter((p) => p.from !== it.id && p.to !== it.id)
      m.moderations = m.moderations.filter((x) => x.moderator !== it.id)
      for (const c of m.constructs) {
        if (c.dimensions) c.dimensions = c.dimensions.filter((d) => d !== it.id)
      }
      doc.layout.constructs = omit(doc.layout.constructs, (k) => k === it.id)
      const own = doc.layout.indicators
      if (own) doc.layout.indicators = omit(own, (k) => k.startsWith(`${it.id}/`))
    }
  }
  m.moderations = m.moderations.filter((x) => m.paths.some((p) => p.id === x.path))
}
