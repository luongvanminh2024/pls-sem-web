// .plsweb files (packages/schemas/model.schema.json, format_version 1): download the drawing and
// open it again. Save level 1 = diagram only (levels 2-3 with data and results come in D5).
// `data.column_codes` keeps "original column header -> code" so a model opened later on new data
// (a new export of the same survey) can rename the columns the same way (D1 step 1.13).
import type { EditOp } from '../../shared/api/uploads'
import { emptyDoc, type Doc } from './model'
import type { EditorSource } from './source'

export interface ColumnCode {
  from: string
  to: string
}

/** Original header -> current name after the renames in `ops`. */
export function currentNames(sourceColumns: string[], ops: EditOp[]): Map<string, string> {
  const now = new Map(sourceColumns.map((c) => [c, c]))
  for (const op of ops) {
    if (op.op !== 'rename') continue
    for (const r of op.renames) {
      for (const [orig, cur] of now) if (cur === r.from) now.set(orig, r.to)
    }
  }
  return now
}

/** Original header -> current name, for every column renamed by the saved edits. */
export function columnCodes(sourceColumns: string[], ops: EditOp[]): ColumnCode[] {
  return [...currentNames(sourceColumns, ops)]
    .filter(([orig, cur]) => orig !== cur)
    .map(([from, to]) => ({ from, to }))
}

/** Old name -> new name for columns renamed between two edit lists (to follow in the model). */
export function renamedBetween(
  sourceColumns: string[],
  before: EditOp[],
  after: EditOp[],
): Map<string, string> {
  const a = currentNames(sourceColumns, before)
  const b = currentNames(sourceColumns, after)
  const out = new Map<string, string>()
  for (const [orig, old] of a) {
    const now = b.get(orig)
    if (now && now !== old) out.set(old, now)
  }
  return out
}

const DEFAULT_RUN = {
  bootstrap_samples: 2000,
  seed: 123,
  significance_level: 0.05,
  test_type: 'two_tailed',
  inner_weights: 'path_weighting',
  max_iterations: 300,
  stop_criterion: 7,
}

export function toPlsweb(doc: Doc, source: EditorSource, name: string): string {
  const now = new Date().toISOString()
  const file = {
    format: 'plsweb',
    format_version: 1,
    name,
    created_at: now,
    updated_at: now,
    save_level: 1,
    model: doc.model,
    layout: doc.layout,
    run_settings: DEFAULT_RUN,
    data: {
      source: source.origin,
      columns: source.columns,
      n_rows: source.nRows,
      ...(source.codes.length ? { column_codes: source.codes } : {}),
    },
  }
  return JSON.stringify(file, null, 2)
}

export type Opened =
  | { ok: true; doc: Doc; name: string; columns: string[]; codes: ColumnCode[] }
  | { ok: false; error: 'notPlsweb' | 'newerVersion' | 'broken' }

/** Reads a .plsweb file; checks the signature and the parts the editor needs. */
export function parsePlsweb(text: string): Opened {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'notPlsweb' }
  }
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'notPlsweb' }
  const f = raw as {
    format?: unknown
    format_version?: unknown
    name?: unknown
    model?: Partial<Doc['model']>
    layout?: Partial<Doc['layout']>
    data?: { columns?: unknown; column_codes?: unknown }
  }
  if (f.format !== 'plsweb') return { ok: false, error: 'notPlsweb' }
  if (typeof f.format_version !== 'number' || f.format_version > 1) {
    return { ok: false, error: 'newerVersion' }
  }
  const m = f.model
  if (!m || !Array.isArray(m.constructs)) return { ok: false, error: 'broken' }
  const doc = emptyDoc()
  doc.model = { constructs: m.constructs, paths: m.paths ?? [], moderations: m.moderations ?? [] }
  doc.layout = { constructs: f.layout?.constructs ?? {}, indicators: f.layout?.indicators ?? {} }
  // A construct without a saved spot gets one on a simple grid.
  doc.model.constructs.forEach((c, i) => {
    doc.layout.constructs[c.id] ??= { x: 200 + (i % 4) * 260, y: 150 + Math.floor(i / 4) * 260 }
  })
  const columns = Array.isArray(f.data?.columns) ? (f.data.columns as string[]) : []
  const codes = Array.isArray(f.data?.column_codes) ? (f.data.column_codes as ColumnCode[]) : []
  return { ok: true, doc, name: typeof f.name === 'string' ? f.name : '', columns, codes }
}

/** Codes from a model that this data can still take: header present, not renamed, code free. */
export function applicableCodes(codes: ColumnCode[], source: EditorSource): ColumnCode[] {
  const renamed = new Set(source.codes.map((c) => c.from))
  const names = new Set(source.columns.map((c) => c.toLowerCase()))
  return codes.filter(
    (c) =>
      source.headers.includes(c.from) && !renamed.has(c.from) && !names.has(c.to.toLowerCase()),
  )
}

/** Columns the model uses that the data does not have. */
export function missingColumns(doc: Doc, source: EditorSource): string[] {
  const have = new Set(source.columns)
  const need = doc.model.constructs.flatMap((c) => c.indicators ?? [])
  return [...new Set(need.filter((c) => !have.has(c)))]
}

/** File name with today's date, like the data exports (dd_mm_yyyy). */
export function plswebName(base: string): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  const date = `${p(d.getDate())}_${p(d.getMonth() + 1)}_${String(d.getFullYear())}`
  const safe = base.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'mo-hinh'
  return `${safe}_${date}.plsweb`
}
