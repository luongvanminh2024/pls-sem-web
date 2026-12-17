// State of the "Upload data" screen (docs/plan.md step 1.1, hybrid preview of 17-12-2026):
// a .csv/.xlsx is first read in the browser for an instant preview, while the file goes to
// storage and R reads it; R's table is the official one and replaces the preview.
import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, NetworkError } from '../../shared/api/client'
import {
  completeUpload,
  fetchDataTable,
  putFile,
  startUpload,
  wakeEngine,
  type DataTable,
  type Upload,
} from '../../shared/api/uploads'
import { readPreview } from './browserPreview'

export type UploadState =
  | { phase: 'idle' }
  | {
      phase: 'working'
      filename: string
      step: 'sending' | 'reading'
      waking: boolean
      /** Browser preview (csv/xlsx only), shown until R's reading arrives. */
      preview: DataTable | null
    }
  | { phase: 'ready'; upload: Upload; table: DataTable; replacedPreview: boolean }
  | { phase: 'error'; code: string; params: Record<string, unknown> }

// R on a free host may be asleep: complete() then answers 503 while it starts.
const WAKE_RETRIES = 6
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
  const run = useRef(0) // a newer file makes answers for an older one irrelevant

  useEffect(() => {
    wakeEngine().catch(() => undefined) // wake R as soon as the screen opens
  }, [])

  const send = useCallback(async (file: File) => {
    const id = ++run.current
    const live = () => id === run.current
    const seen: { preview: DataTable | null } = { preview: null }
    const patch = (step: 'sending' | 'reading', waking = false) => {
      if (live())
        setState({ phase: 'working', filename: file.name, step, waking, preview: seen.preview })
    }
    try {
      patch('sending')
      wakeEngine().catch(() => undefined)
      void readPreview(file).then((table) => {
        seen.preview = table
        setState((s) => (live() && s.phase === 'working' ? { ...s, preview: table } : s))
      })
      const started = await startUpload(file)
      await putFile(started.put_url, file)
      patch('reading')
      let upload: Upload | null = null
      for (let attempt = 0; upload === null; attempt++) {
        try {
          upload = await completeUpload(started.upload_id)
        } catch (err) {
          const asleep = err instanceof ApiError && err.code === 'r_not_responding'
          if (!asleep || attempt >= WAKE_RETRIES) throw err
          patch('reading', true)
          await sleep(WAKE_WAIT_MS)
        }
      }
      if (upload.status !== 'ready') {
        if (live()) setState({ phase: 'error', code: upload.error_code || 'unknown', params: {} })
        return
      }
      const table = await fetchDataTable(upload.data_url)
      if (live())
        setState({ phase: 'ready', upload, table, replacedPreview: seen.preview !== null })
    } catch (err) {
      if (live()) setState({ phase: 'error', ...errorOf(err) })
    }
  }, [])

  return { state, send }
}
