// /api/v1/uploads calls and the direct PUT of a file to storage (dev/plan.md section 2.2).
// Types of Django answers come from the OpenAPI document (schema.gen.ts); the data_table read
// from storage follows packages/schemas/data.schema.json.
import { apiFetch, ApiError, fetchJson, NetworkError } from './client'
import type { components } from './schema.gen'

export type Upload = components['schemas']['UploadOut']
export type Column = components['schemas']['ColumnOut']

/** The whole table R read (data.schema.json, data_table): values[j][i] = row i of column j. */
export interface DataTable {
  message: 'data_table'
  n_rows: number
  n_cols: number
  columns: Column[]
  values: (number | string | null)[][]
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

/** Starts waking the R engine (free hosts sleep); the answer is not needed. */
export const wakeEngine = () =>
  apiFetch<components['schemas']['WakeOut']>('/api/v1/engine/wake', { method: 'POST' })
