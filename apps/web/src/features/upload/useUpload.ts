// State of the "Upload data" screen (docs/plan.md step 1.1): send the file to storage, have R
// read it, then load the table for the preview.
import { useCallback, useState } from 'react'
import { ApiError, NetworkError } from '../../shared/api/client'
import {
  completeUpload,
  fetchDataTable,
  putFile,
  startUpload,
  type DataTable,
  type Upload,
} from '../../shared/api/uploads'

export type UploadState =
  | { phase: 'idle' }
  | { phase: 'sending'; filename: string }
  | { phase: 'reading'; filename: string; waking: boolean }
  | { phase: 'ready'; upload: Upload; table: DataTable }
  | { phase: 'error'; code: string; params: Record<string, unknown> }

// R on a free host may be asleep: complete() then answers 503 while it starts.
const WAKE_RETRIES = 4
const WAKE_WAIT_MS = 5000

const sleep = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms)
  })

function errorOf(err: unknown): { code: string; params: Record<string, unknown> } {
  if (err instanceof ApiError) return { code: err.code, params: err.params }
  if (err instanceof NetworkError) return { code: 'network', params: {} }
  return { code: 'unknown', params: {} }
}

/** Upload flow for one file at a time. */
export function useUpload() {
  const [state, setState] = useState<UploadState>({ phase: 'idle' })

  const send = useCallback(async (file: File) => {
    try {
      setState({ phase: 'sending', filename: file.name })
      const started = await startUpload(file)
      await putFile(started.put_url, file)
      setState({ phase: 'reading', filename: started.filename, waking: false })
      let upload: Upload | null = null
      for (let attempt = 0; upload === null; attempt++) {
        try {
          upload = await completeUpload(started.upload_id)
        } catch (err) {
          const asleep = err instanceof ApiError && err.code === 'r_not_responding'
          if (!asleep || attempt >= WAKE_RETRIES) throw err
          setState({ phase: 'reading', filename: started.filename, waking: true })
          await sleep(WAKE_WAIT_MS)
        }
      }
      if (upload.status !== 'ready') {
        setState({ phase: 'error', code: upload.error_code || 'unknown', params: {} })
        return
      }
      const table = await fetchDataTable(upload.data_url)
      setState({ phase: 'ready', upload, table })
    } catch (err) {
      setState({ phase: 'error', ...errorOf(err) })
    }
  }, [])

  return { state, send }
}
