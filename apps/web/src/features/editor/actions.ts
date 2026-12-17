// Changes to the drawn model, written as plain functions on a copy of the document (the store's
// `run` keeps the state before each one, so every change can be undone).
import { indKey, nextId, placeOf, sameName, type Doc, type Point, type Side } from './model'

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

/**
 * Name for a construct made from these columns: their shared start without the item
 * number (IMAG1..IMAG5 → IMAG, Q1_a + Q1_b → Q1). Falls back to "<base> N" when the
 * columns share fewer than two letters. A taken name gets " 2", " 3"… The user can
 * still change it: the name box opens right after.
 */
export function suggestName(doc: Doc, columns: string[], base: string): string {
  let stem = columns[0] ?? ''
  for (const c of columns.slice(1)) {
    let i = 0
    while (i < stem.length && i < c.length && stem[i]?.toLowerCase() === c[i]?.toLowerCase()) i++
    stem = stem.slice(0, i)
  }
  stem = stem.replace(/[\d\s._-]+$/, '')
  if (columns.length === 1) stem = (columns[0] ?? '').replace(/[\s._-]*\d+$/, '')
  if (stem.replace(/[^\p{L}]/gu, '').length < 2) return freeName(doc, base)
  if (!doc.model.constructs.some((c) => sameName(c.name, stem))) return stem
  let i = 2
  while (doc.model.constructs.some((c) => sameName(c.name, `${stem} ${String(i)}`))) i++
  return `${stem} ${String(i)}`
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

/** Adds a path from one circle to another; false when it is a loop or already there. */
export function addPath(doc: Doc, from: string, to: string): boolean {
  const m = doc.model
  if (from === to || m.paths.some((p) => p.from === from && p.to === to)) return false
  m.paths.push({
    id: nextId(
      'p',
      m.paths.map((p) => p.id),
    ),
    from,
    to,
  })
  return true
}

/** Attaches a moderator to a path; returns why not when it cannot. */
export function addModeration(doc: Doc, moderator: string, pid: string): 'self' | 'dup' | null {
  const m = doc.model
  const p = m.paths.find((x) => x.id === pid)
  if (!p) return 'dup'
  if (p.from === moderator || p.to === moderator) return 'self'
  if (m.moderations.some((x) => x.moderator === moderator && x.path === pid)) return 'dup'
  m.moderations.push({
    id: nextId(
      'm',
      m.moderations.map((x) => x.id),
    ),
    moderator,
    path: pid,
  })
  return null
}

/** Builds a higher-order construct from two or more constructs, placed to their left. */
export function addHigherOrder(doc: Doc, name: string, dims: string[]): string {
  const places = dims.map((d) => placeOf(doc, d))
  const x = places.reduce((a, p) => a + p.x, 0) / places.length - 180
  const y = places.reduce((a, p) => a + p.y, 0) / places.length
  const id = nextId(
    'c',
    doc.model.constructs.map((c) => c.id),
  )
  doc.model.constructs.push({
    id,
    name,
    type: 'higher_order',
    measurement: 'reflective',
    dimensions: dims,
    hoc_method: 'two_stage',
  })
  doc.layout.constructs[id] = { x: Math.round(x), y: Math.round(y), indicator_side: 'left' }
  return id
}

export interface Issue {
  /** Construct to select when the issue is clicked. */
  id: string
  key: string
  params: Record<string, string>
}

/** Model check before running (2.6): what is missing or wrong, and which circles to mark red. */
/** `columns`: the data's columns; an indicator not among them (deleted or renamed) is an error. */
export function validate(doc: Doc, columns?: string[]): { issues: Issue[]; bad: string[] } {
  const m = doc.model
  const issues: Issue[] = []
  const bad = new Set<string>()
  const nameOf = (id: string) => m.constructs.find((c) => c.id === id)?.name ?? id
  const inHoc = new Set(m.constructs.flatMap((c) => c.dimensions ?? []))
  if (!m.constructs.length) issues.push({ id: '', key: 'val.empty', params: {} })
  for (const c of m.constructs) {
    if (c.type === 'first_order' && !c.indicators?.length) {
      issues.push({ id: c.id, key: 'val.noInd', params: { c: c.name } })
      bad.add(c.id)
    }
    const gone = columns ? (c.indicators ?? []).filter((x) => !columns.includes(x)) : []
    if (gone.length) {
      issues.push({ id: c.id, key: 'val.noColumn', params: { c: c.name, cols: gone.join(', ') } })
      bad.add(c.id)
    }
    if (c.type === 'higher_order' && (c.dimensions?.length ?? 0) < 2) {
      issues.push({ id: c.id, key: 'val.hocDims', params: { c: c.name } })
      bad.add(c.id)
    }
    const linked =
      m.paths.some((p) => p.from === c.id || p.to === c.id) ||
      m.moderations.some((x) => x.moderator === c.id) ||
      c.type === 'higher_order' ||
      inHoc.has(c.id)
    if (!linked && m.constructs.length > 1) {
      issues.push({ id: c.id, key: 'val.isolated', params: { c: c.name } })
      bad.add(c.id)
    }
  }
  if (m.constructs.length && !m.paths.length) {
    issues.push({ id: '', key: 'val.noPath', params: {} })
  }
  const loop = findCycle(doc)
  if (loop) {
    loop.forEach((id) => bad.add(id))
    issues.push({
      id: loop[0] ?? '',
      key: 'val.cycle',
      params: { list: loop.map(nameOf).join(' → ') },
    })
  }
  return { issues, bad: [...bad] }
}

/** A loop of paths (A → B → … → A), PLS-SEM needs a model without one. */
function findCycle(doc: Doc): string[] | null {
  const next = new Map<string, string[]>()
  for (const p of doc.model.paths) next.set(p.from, [...(next.get(p.from) ?? []), p.to])
  const state = new Map<string, 1 | 2>()
  const walk = (u: string, stack: string[]): string[] | null => {
    state.set(u, 1)
    for (const v of next.get(u) ?? []) {
      if (state.get(v) === 1) return [...stack.slice(stack.indexOf(v)), u, v]
      if (!state.has(v)) {
        const found = walk(v, [...stack, u])
        if (found) return found
      }
    }
    state.set(u, 2)
    return null
  }
  for (const c of doc.model.constructs) {
    if (!state.has(c.id)) {
      const found = walk(c.id, [])
      if (found) return found
    }
  }
  return null
}

/** Follows renamed data columns (old -> new) in the indicators and their saved box spots. */
export function renameColumns(doc: Doc, renames: Map<string, string>) {
  for (const c of doc.model.constructs) {
    if (c.indicators) c.indicators = c.indicators.map((x) => renames.get(x) ?? x)
  }
  const own = doc.layout.indicators
  if (!own) return
  const next: typeof own = {}
  for (const [key, spot] of Object.entries(own)) {
    const [cid = '', col = ''] = key.split('/')
    next[indKey(cid, renames.get(col) ?? col)] = spot
  }
  doc.layout.indicators = next
}
