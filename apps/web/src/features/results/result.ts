// The result document R writes (packages/schemas/result.schema.json), the parts the results
// screen reads, and the runs kept in the browser so a reload of #results/<job id> still has the
// drawing the numbers belong to.
import type { Edits } from '../../shared/api/uploads'
import type { Doc } from '../editor/model'

export interface Column {
  key: string
  label_key: string
  type: 'text' | 'number' | 'integer' | 'pvalue' | 'percent'
  decimals?: number
}

export interface Highlight {
  row: number
  col: number
  level: 'ok' | 'warn' | 'bad'
}

export interface TableBlock {
  id: string
  kind: 'table'
  tab: string
  title_key: string
  columns: Column[]
  rows: (string | number | null)[][]
  highlights?: Highlight[]
  notes?: { code: string; key: string }[]
}

export interface ROutputBlock {
  id: string
  kind: 'r_output'
  tab: string
  title_key: string
  command?: string
  text: string
}

export interface Estimate {
  estimate?: number | null
}

export interface OverlayBlock {
  id: string
  kind: 'diagram_overlay'
  tab: string
  paths: Record<string, Estimate>
  moderations: Record<string, Estimate>
  constructs: Record<string, { r2?: number | null; r2_adj?: number | null }>
  indicators: Record<string, Record<string, Estimate>>
}

export type Block =
  TableBlock | ROutputBlock | OverlayBlock | { id: string; kind: string; tab: string }

export interface ResultDoc {
  analysis: string
  engine: { name: string; version: string; r_version?: string }
  created_at: string
  blocks: Block[]
}

/** Result tabs in the prototype's order (M4); a tab shows only when R sent blocks for it. */
export const TABS = ['basic', 'rel', 'disc', 'vif', 'boot', 'med', 'mod', 'hoc', 'pred', 'mga']

export const overlayOf = (r: ResultDoc) =>
  r.blocks.find((b): b is OverlayBlock => b.kind === 'diagram_overlay')

/** Numbers as the prototype shows them: three decimals, a dot as separator (like R). */
export function fmt(v: unknown, decimals = 3): string {
  if (v === null || v === undefined || v === '') return ''
  if (typeof v === 'string') return v
  if (typeof v !== 'number') return JSON.stringify(v)
  return v.toFixed(decimals)
}

// ---------- runs kept in the browser ----------
export interface SavedRun {
  jobId: string
  /** Editor key the model came from (upload id or "mobi"), for "← Edit model". */
  key: string
  name: string
  doc: Doc
  result: ResultDoc
  at: number
  /** The data edits the run used (dataStamp), to tell when the data changed since (step 1.8). */
  data?: string
}

/** What the numbers depend on in the saved edits: the operations, not which columns are hidden. */
export const dataStamp = (edits: Edits) => JSON.stringify(edits.ops)

/** The run's data was edited since: its numbers are out of date ("needs a re-run"). */
export const isStale = (run: SavedRun, edits: Edits) =>
  run.data !== undefined && run.data !== dataStamp(edits)

const PREFIX = 'plsweb.run.'
const memory = new Map<string, SavedRun>()
const KEEP = 5

export function saveRun(run: SavedRun) {
  memory.set(run.jobId, run)
  try {
    localStorage.setItem(PREFIX + run.jobId, JSON.stringify(run))
    // Keep only the last few runs: results can be large.
    const old = Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .map((k) => ({
        k,
        at: (JSON.parse(localStorage.getItem(k) ?? '{}') as { at?: number }).at ?? 0,
      }))
      .sort((a, b) => b.at - a.at)
      .slice(KEEP)
    for (const o of old) localStorage.removeItem(o.k)
  } catch {
    // Storage full or blocked: the results screen still gets the run from memory.
  }
}

/** Newest run made from this upload (or the sample), from this browser. */
export function lastRunOf(key: string): SavedRun | null {
  let best: SavedRun | null = null
  const consider = (r: SavedRun | null) => {
    if (r && r.key === key && (!best || r.at > best.at)) best = r
  }
  for (const r of memory.values()) consider(r)
  try {
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(PREFIX)) continue
      consider(JSON.parse(localStorage.getItem(k) ?? 'null') as SavedRun | null)
    }
  } catch {
    // Storage blocked: memory only.
  }
  return best
}

export function loadRun(jobId: string): SavedRun | null {
  const kept = memory.get(jobId)
  if (kept) return kept
  try {
    const text = localStorage.getItem(PREFIX + jobId)
    return text ? (JSON.parse(text) as SavedRun) : null
  } catch {
    return null
  }
}
