// The user's edits to a table (docs/plan.md 1.4-1.6): a list of operations kept apart from the
// file. R applies them for real when the user saves (R/data.R apply_edits); this file applies
// them the same way in the browser so the editor can show the result at once. Column means and
// the filling of empty cells always come from R (data_table.means), never from here.
import type { Cell, Column, DataTable, EditOp } from '../../shared/api/uploads'

/** A table in the browser: column-major values and a stable id per row. */
export interface Grid {
  columns: Column[]
  rowIds: string[]
  values: Cell[][]
}

const cellKey = (row: string, col: string) => `${row}\u0000${col}`

/** Text that reads as a number, like R's as_number_if_possible (a decimal comma is accepted). */
export function parseNumber(text: string): number | null {
  const s = text.trim()
  if (s === '') return null
  const n = Number(s.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

/** The table as read, with row ids ("1".."n" when R did not send them). */
export function gridOf(table: DataTable): Grid {
  return {
    columns: table.columns,
    rowIds: table.row_ids ?? Array.from({ length: table.n_rows }, (_, i) => String(i + 1)),
    values: table.values,
  }
}

/** Applies the edits in order; edits on a row or column that no longer exists are skipped. */
export function applyEdits(source: Grid, ops: EditOp[]): Grid {
  let columns = [...source.columns]
  let rowIds = [...source.rowIds]
  let values = source.values.map((col) => [...col])
  for (const op of ops) {
    if (op.op === 'set') {
      const i = rowIds.indexOf(op.row)
      const j = columns.findIndex((c) => c.name === op.col)
      const col = values[j]
      if (i >= 0 && col) col[i] = op.value ?? null
    } else if (op.op === 'delete_rows') {
      const gone = new Set(op.rows)
      const keep = rowIds.map((id) => !gone.has(id))
      rowIds = rowIds.filter((_, i) => keep[i])
      values = values.map((col) => col.filter((_, i) => keep[i]))
    } else if (op.op === 'add_row') {
      if (!rowIds.includes(op.row)) {
        rowIds.push(op.row)
        values.forEach((col, j) => {
          const name = columns[j]?.name ?? ''
          col.push(op.values[name] ?? null)
        })
      }
    } else if (op.op === 'rename') {
      // 1.13: `from` is the name at this point of the list; a missing one is skipped.
      const names = columns.map((c) => c.name)
      for (const r of op.renames) {
        const j = names.indexOf(r.from)
        if (j >= 0) names[j] = r.to
      }
      columns = columns.map((c, j) => ({ ...c, name: names[j] ?? c.name }))
    } else {
      const gone = new Set(op.cols)
      const keep = columns.map((c) => !gone.has(c.name))
      columns = columns.filter((_, j) => keep[j])
      values = values.filter((_, j) => keep[j])
    }
  }
  // A text column whose every filled cell is now a number counts as numeric again (as in R).
  columns = columns.map((c, j) =>
    c.type === 'text' &&
    (values[j] ?? []).every((v) => v === null || typeof v === 'number' || parseNumber(v) !== null)
      ? { name: c.name, type: 'numeric' as const, ...(c.hint ? { hint: c.hint } : {}) }
      : c,
  )
  return { columns, rowIds, values }
}

/** Cells the user typed a number into (shown in blue); typing nothing leaves a mean-filled cell. */
export function editedCells(ops: EditOp[]): Set<string> {
  const out = new Set<string>()
  for (const op of ops) {
    if (op.op === 'set') {
      if (op.value === null) out.delete(cellKey(op.row, op.col))
      else out.add(cellKey(op.row, op.col))
    } else if (op.op === 'add_row') {
      for (const [col, v] of Object.entries(op.values))
        if (v !== null) out.add(cellKey(op.row, col))
    }
  }
  return out
}

export const isEdited = (edited: Set<string>, row: string, col: string) =>
  edited.has(cellKey(row, col))

/** Counts for the summary line: cells edited, rows deleted / added, columns deleted / renamed. */
export function summarize(ops: EditOp[]): {
  e: number
  d: number
  a: number
  c: number
  r: number
} {
  const cells = new Set<string>()
  const renamed = new Set<string>()
  let d = 0
  let a = 0
  let c = 0
  for (const op of ops) {
    if (op.op === 'set') cells.add(cellKey(op.row, op.col))
    else if (op.op === 'delete_rows') d += op.rows.length
    else if (op.op === 'add_row') a += 1
    else if (op.op === 'rename') op.renames.forEach((x) => renamed.add(x.to))
    else c += op.cols.length
  }
  return { e: cells.size, d, a, c, r: renamed.size }
}

/**
 * 1.13: codes whose column is gone from the source (the question was reworded in the form, or
 * the column was removed), so the user can give the new column its code again.
 */
export function unmatchedRenames(source: Grid, ops: EditOp[]): { from: string; to: string }[] {
  let names = source.columns.map((c) => c.name)
  const out: { from: string; to: string }[] = []
  for (const op of ops) {
    if (op.op === 'rename') {
      for (const r of op.renames) {
        const j = names.indexOf(r.from)
        if (j >= 0) names[j] = r.to
        else if (!names.includes(r.to)) out.push(r)
      }
    } else if (op.op === 'delete_cols') {
      names = names.filter((n) => !op.cols.includes(n))
    }
  }
  return out
}

/** A variable code: a letter, then letters, digits or _ (30 at most), as R model formulas need. */
export const CODE_RE = /^[A-Za-z][A-Za-z0-9_]{0,29}$/

/**
 * Checks new names against the pattern and the other columns (case is ignored, as R would
 * clash on e.g. cusa1 / CUSA1 in some exports). Returns an error key or null.
 */
export function checkRenames(
  columns: string[],
  renames: { from: string; to: string }[],
): { key: string; params: Record<string, string> } | null {
  for (const r of renames)
    if (!CODE_RE.test(r.to)) return { key: 'edit.codeBad', params: { v: r.to } }
  const after = columns.map((n) => renames.find((r) => r.from === n)?.to ?? n)
  const seen = new Set<string>()
  for (const n of after) {
    const k = n.toLowerCase()
    if (seen.has(k)) return { key: 'edit.codeTaken', params: { v: n } }
    seen.add(k)
  }
  return null
}

/** Id for a new row: n1, n2… (never clashes with rows of the file, even after a refresh). */
export function nextRowId(ops: EditOp[]): string {
  let max = 0
  for (const op of ops) if (op.op === 'add_row') max = Math.max(max, Number(op.row.slice(1)))
  return `n${String(max + 1)}`
}

/** Column means from R, by column name. */
export function meansOf(table: DataTable): Map<string, number | null> {
  return new Map(table.columns.map((c, j) => [c.name, table.means?.[j] ?? null]))
}

/** Empty cells of numeric columns that R's column mean fills (step 1.2). */
export function imputedCells(
  grid: Grid,
  means: Map<string, number | null>,
): { row: string; col: string; value: number }[] {
  const out: { row: string; col: string; value: number }[] = []
  grid.columns.forEach((c, j) => {
    const mean = means.get(c.name)
    if (c.type !== 'numeric' || mean === null || mean === undefined) return
    ;(grid.values[j] ?? []).forEach((v, i) => {
      if (v === null) out.push({ row: grid.rowIds[i] ?? '', col: c.name, value: mean })
    })
  })
  return out
}

/** Text columns where most filled cells are numbers: likely survey items with a typo. */
export function mostlyNumeric(grid: Grid): string[] {
  return grid.columns
    .filter((c, j) => {
      if (c.type !== 'text') return false
      const filled = (grid.values[j] ?? []).filter(
        (v): v is number | string => v !== null && v !== '',
      )
      const numbers = filled.filter((v) => typeof v === 'number' || parseNumber(v) !== null)
      return filled.length > 0 && numbers.length / filled.length > 0.5
    })
    .map((c) => c.name)
}

/** The question group of a form column: the part before "[" (Google Forms grids), no "(1)". */
const groupOf = (title: string) =>
  (title.split('[')[0] ?? title).replace(/\([^)]*\)/g, ' ').trim() || title

/**
 * 1.13 suggestion for a code: first letters of the words of the column's question group, without
 * Vietnamese accents, upper case, 7 letters at most ("Mối quan tâm về môi trường" -> MQTVMT).
 * For several columns the first one's group (columns of one Forms grid share it).
 */
export function suggestPrefix(titles: string[]): string {
  const groups = titles.map(groupOf)
  const base = groups[0] ?? ''
  const plain = base.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'D')
  const letters = plain
    .split(/[^A-Za-z0-9]+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .map((w) => w.charAt(0).toUpperCase())
    .join('')
  return (letters || 'X').slice(0, 7)
}

/** First free number after `prefix` among other columns (so MQTVMT1-3 taken -> 4). */
export function nextNumber(prefix: string, columns: string[]): number {
  const re = new RegExp(`^${prefix}(\\d+)$`, 'i')
  let max = 0
  for (const c of columns) {
    const m = re.exec(c)
    if (m?.[1]) max = Math.max(max, Number(m[1]))
  }
  return max + 1
}
