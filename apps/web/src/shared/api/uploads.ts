// /api/v1/uploads calls and the direct PUT of a file to storage (dev/plan.md section 2.2).
// Types of Django answers come from the OpenAPI document (schema.gen.ts); the data_table read
// from storage follows packages/schemas/data.schema.json.
import { apiFetch, ApiError, fetchJson, NetworkError } from './client'
import type { components } from './schema.gen'

export type Upload = components['schemas']['UploadOut']
export type EditOp = components['schemas']['EditsIn']['ops'][number]
export interface Edits {
  ops: EditOp[]
  hidden: string[]
}

/** One column of a data_table; a text column names its first cell that is not a number. */
export interface Column {
  name: string
  type: 'numeric' | 'text'
  first_text_row?: string
  first_text_value?: string
}

export type Cell = number | string | null

/** A whole table (data.schema.json, data_table): values[j][i] = row i of column j. */
export interface DataTable {
  message: 'data_table'
  n_rows: number
  n_cols: number
  columns: Column[]
  /** Stable row ids ("1".."n" from the file, "n1", "n2"… added by the user); R adds them. */
  row_ids?: string[]
  /** Column means computed by R (null for text or empty columns). */
  means?: (number | null)[]
  values: Cell[][]
}

export const startUpload = (file: File) =>
  apiFetch<Upload>('/api/v1/uploads', {
    method: 'POST',
    body: JSON.stringify({ filename: file.name, size_bytes: file.size }),
  })

export const completeUpload = (id: string) =>
  apiFetch<Upload>(`/api/v1/uploads/${id}/complete`, { method: 'POST' })

/** Sends the file itself straight to storage through the short-lived link. */
export async function putFile(url: string, file: File): Promise<void> {
  let res: Response
  try {
    res = await fetch(url, { method: 'PUT', body: file })
  } catch (err) {
    throw new NetworkError(err instanceof Error ? err.message : 'network error')
  }
  if (!res.ok) throw new ApiError(res.status, 'upload_failed')
}

export const fetchDataTable = (url: string) => fetchJson<DataTable>(url)

/** Django fetches a shared Google Sheet / OneDrive Excel file into storage (then call complete). */
export const uploadFromLink = (url: string) =>
  apiFetch<Upload>('/api/v1/uploads/from-link', { method: 'POST', body: JSON.stringify({ url }) })

/** Fetches the sheet again from its link (new answers); saved edits are applied again by R. */
export const refreshUpload = (id: string) =>
  apiFetch<Upload>(`/api/v1/uploads/${id}/refresh`, { method: 'POST' })

export const getUpload = (id: string) => apiFetch<Upload>(`/api/v1/uploads/${id}`)

/** Stores the edits; R applies them and writes the edited table and the CSV/XLSX exports. */
export const saveEdits = (id: string, edits: Edits) =>
  apiFetch<Upload>(`/api/v1/uploads/${id}/edits`, { method: 'PUT', body: JSON.stringify(edits) })

/** Downloads a file from a short-lived storage link and saves it under `filename`. */
export async function downloadFile(url: string, filename: string): Promise<void> {
  let res: Response
  try {
    res = await fetch(url)
  } catch (err) {
    throw new NetworkError(err instanceof Error ? err.message : 'network error')
  }
  if (!res.ok) throw new ApiError(res.status, 'download_failed')
  const href = URL.createObjectURL(await res.blob())
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  a.click()
  setTimeout(() => {
    URL.revokeObjectURL(href)
  }, 10000)
}

/** Starts waking the R engine (free hosts sleep); the answer is not needed. */
export const wakeEngine = () =>
  apiFetch<components['schemas']['WakeOut']>('/api/v1/engine/wake', { method: 'POST' })
