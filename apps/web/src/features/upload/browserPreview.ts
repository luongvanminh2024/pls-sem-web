// Quick preview read in the browser, only for .csv and .xlsx (user's choice, 17-12-2026): it shows
// the table at once while the server (R) reads the file. R's reading stays the official one and
// replaces this preview when it arrives, so this mirrors R/data.R closely but is never used for
// analysis. .sav is read by R only. Parsers load on demand, so they do not slow the first page.
import type { DataTable } from '../../shared/api/uploads'

type Cell = string | number | boolean | Date | null | undefined

/** Same rule as R's as_number_if_possible(): numbers when every filled cell is a number. */
function toColumn(raw: Cell[]): { type: 'numeric' | 'text'; values: (number | string | null)[] } {
  const text = raw.map((v) =>
    v === null || v === undefined
      ? null
      : v instanceof Date
        ? v
            .toISOString()
            .replace('T', ' ')
            .replace(/\.\d+Z$/, '')
        : typeof v === 'boolean'
          ? v
            ? '1'
            : '0'
          : String(v).trim(),
  )
  const filled = text.map((v) => (v === '' || v === 'NA' ? null : v))
  for (const comma of [false, true]) {
    const nums = filled.map((v) => (v === null ? null : Number(comma ? v.replace(',', '.') : v)))
    if (nums.every((n, i) => filled[i] === null || (n !== null && Number.isFinite(n)))) {
      return { type: 'numeric', values: nums }
    }
  }
  return { type: 'text', values: filled }
}

/** Header row + data rows into a data_table; same naming rules as R (V1…, name_1…). */
function toTable(rows: Cell[][]): DataTable | null {
  const [header, ...body] = rows
  if (!header || body.length === 0) return null
  const width = Math.max(header.length, ...body.map((r) => r.length))
  if (width === 0) return null
  const seen = new Map<string, number>()
  const names = Array.from({ length: width }, (_, j) => {
    const raw = header[j]
    const base =
      raw === null || raw === undefined || String(raw).trim() === ''
        ? `V${String(j + 1)}`
        : String(raw).trim()
    const n = seen.get(base) ?? 0
    seen.set(base, n + 1)
    return n === 0 ? base : `${base}_${String(n)}`
  })
  const columns = names.map((name, j) => ({ name, ...toColumn(body.map((r) => r[j])) }))
  return {
    message: 'data_table',
    n_rows: body.length,
    n_cols: width,
    columns: columns.map(({ name, type }) => ({ name, type })),
    values: columns.map((c) => c.values),
  }
}

/** Reads a .csv or .xlsx file for the preview; null for other files or when it cannot. */
export async function readPreview(file: File): Promise<DataTable | null> {
  const name = file.name.toLowerCase()
  try {
    if (name.endsWith('.csv')) {
      const { default: Papa } = await import('papaparse')
      const raw = await file.text()
      const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw // drop a UTF-8 BOM
      const parsed = Papa.parse<string[]>(text, {
        skipEmptyLines: 'greedy',
        delimitersToGuess: [',', ';', '\t'],
      })
      return toTable(parsed.data)
    }
    if (name.endsWith('.xlsx')) {
      const { readSheet } = await import('read-excel-file/browser')
      return toTable(await readSheet(file))
    }
  } catch {
    // A preview that fails is simply not shown; R's reading reports real problems.
  }
  return null
}
