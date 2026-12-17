// State of the "Upload data" screen (docs/plan.md D1).
// 1.1: a .csv/.xlsx is first read in the browser for an instant preview (hybrid preview of
//      17-12-2026) while the file goes to storage and R reads it; R's table is the official one.
// 1.4-1.7: edits are saved as a list of operations; R applies them, fills empty cells with the
//      column mean and writes the CSV/XLSX exports. The screen then shows R's edited table.
import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, NetworkError } from '../../shared/api/client'
import {
  completeUpload,
  downloadFile,
  fetchDataTable,
  getUpload,
  putFile,
  refreshUpload,
  saveEdits,
  startUpload,
  uploadFromLink,
  wakeEngine,
  type DataTable,
  type Edits,
  type Upload,
} from '../../shared/api/uploads'
import { readPreview } from './browserPreview'

export interface Ready {
  phase: 'ready'
  upload: Upload
  /** The table R read from the file (edits apply to it). */
  source: DataTable
  /** R's edited table once edits are saved, else the source. Means come from here. */
  official: DataTable
  replacedPreview: boolean
}

export type UploadState =
  | { phase: 'idle' }
  | {
      phase: 'working'
      filename: string
      step: 'sending' | 'reading' | 'opening' | 'fetching'
      waking: boolean
      /** Browser preview (csv/xlsx only), shown until R's reading arrives. */
      preview: DataTable | null
    }
  | Ready
  | { phase: 'error'; code: string; params: Record<string, unknown> }

// R on a free host may be asleep: it then answers 503 (r_not_responding) while it starts.
const WAKE_RETRIES = 6
const WAKE_WAIT_MS = 5000

const sleep = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms)
  })

export function errorOf(err: unknown): { code: string; params: Record<string, unknown> } {
  if (err instanceof ApiError) return { code: err.code, params: err.params }
  if (err instanceof NetworkError) return { code: 'network', params: {} }
  return { code: 'unknown', params: {} }
}

/** Calls R through Django, retrying while a sleeping R host wakes up. */
export async function whileWaking<T>(call: () => Promise<T>, onWaking: () => void): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await call()
    } catch (err) {
      const asleep = err instanceof ApiError && err.code === 'r_not_responding'
      if (!asleep || attempt >= WAKE_RETRIES) throw err
      onWaking()
      await sleep(WAKE_WAIT_MS)
    }
  }
}

/** The ready state of an upload: R's source table, and R's edited table when there is one. */
export async function loadReady(upload: Upload, replacedPreview: boolean): Promise<Ready> {
  const source = await fetchDataTable(upload.data_url)
  const official = upload.prepared_url ? await fetchDataTable(upload.prepared_url) : source
  return { phase: 'ready', upload, source, official, replacedPreview }
}

/** Shows `#upload/<id>` in the address bar so a reload reopens the same data. */
function rememberId(id: string) {
  const hash = `#upload/${id}`
  if (window.location.hash !== hash) window.history.replaceState(null, '', hash)
}

export const editsOf = (upload: Upload): Edits => {
  const e = upload.edits as Partial<Edits>
  return { ops: e.ops ?? [], hidden: e.hidden ?? [] }
}

/**
 * Edits to show: the saved ones, or, before the first save, e-mail / timestamp / ID columns
 * (R's column hint) hidden by default (1.12). Hiding only affects the screen; the user can show
 * them again in the editor, and once saved their own choice is kept.
 */
export const shownEdits = (upload: Upload, table: DataTable): Edits => {
  const saved = editsOf(upload)
  if (upload.prepared_url) return saved
  const auto = table.columns.filter((c) => c.hint).map((c) => c.name)
  return { ops: saved.ops, hidden: [...new Set([...saved.hidden, ...auto])] }
}

/** Upload flow for one file (or one saved upload) at a time. */
export function useUpload(openId?: string) {
  const [state, setState] = useState<UploadState>({ phase: 'idle' })
  const run = useRef(0) // a newer file makes answers for an older one irrelevant

  useEffect(() => {
    wakeEngine().catch(() => undefined) // wake R as soon as the screen opens
  }, [])

  const open = useCallback(async (id: string) => {
    const runId = ++run.current
    const live = () => runId === run.current
    setState({ phase: 'working', filename: '', step: 'opening', waking: false, preview: null })
    try {
      const upload = await getUpload(id)
      if (upload.status !== 'ready') throw new ApiError(404, 'upload_not_found')
      const ready = await loadReady(upload, false)
      if (live()) setState(ready)
    } catch (err) {
      if (live()) setState({ phase: 'error', ...errorOf(err) })
    }
  }, [])

  useEffect(() => {
    if (openId && run.current === 0) void open(openId)
  }, [openId, open])

  const send = useCallback(async (file: File) => {
    const runId = ++run.current
    const live = () => runId === run.current
    const seen: { preview: DataTable | null } = { preview: null }
    const patch = (step: 'sending' | 'reading', waking = false) => {
      if (live()) {
        setState({ phase: 'working', filename: file.name, step, waking, preview: seen.preview })
      }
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
      const upload = await whileWaking(
        () => completeUpload(started.upload_id),
        () => {
          patch('reading', true)
        },
      )
      if (upload.status !== 'ready') {
        if (live()) setState({ phase: 'error', code: upload.error_code || 'unknown', params: {} })
        return
      }
      const ready = await loadReady(upload, seen.preview !== null)
      if (live()) {
        rememberId(upload.upload_id)
        setState(ready)
      }
    } catch (err) {
      const e = errorOf(err)
      if (e.code === 'file_too_large') {
        // 1.3: say how big the file is next to the limit.
        e.code = 'file_too_large_size'
        e.params = { ...e.params, size_mb: (file.size / (1024 * 1024)).toFixed(1) }
      }
      if (live()) setState({ phase: 'error', ...e })
    }
  }, [])

  /** 1.9-1.10: Django fetches a shared sheet, then R reads it like an uploaded file. */
  const fromLink = useCallback(async (url: string) => {
    const runId = ++run.current
    const live = () => runId === run.current
    const patch = (step: 'fetching' | 'reading', waking = false) => {
      if (live()) setState({ phase: 'working', filename: '', step, waking, preview: null })
    }
    try {
      patch('fetching')
      wakeEngine().catch(() => undefined)
      const started = await uploadFromLink(url)
      patch('reading')
      const upload = await whileWaking(
        () => completeUpload(started.upload_id),
        () => {
          patch('reading', true)
        },
      )
      if (upload.status !== 'ready') {
        if (live()) setState({ phase: 'error', code: upload.error_code || 'unknown', params: {} })
        return
      }
      const ready = await loadReady(upload, false)
      if (live()) {
        rememberId(upload.upload_id)
        setState(ready)
      }
    } catch (err) {
      if (live()) setState({ phase: 'error', ...errorOf(err) })
    }
  }, [])

  /** 1.11: fetch new answers from the link; throws for the panel to show. */
  const refresh = useCallback(async (id: string, onWaking: () => void) => {
    const upload = await whileWaking(() => refreshUpload(id), onWaking)
    const ready = await loadReady(upload, false)
    setState(ready)
    return ready
  }, [])

  /** Saves edits through R; throws ApiError/NetworkError for the editor to show. */
  const save = useCallback(async (id: string, edits: Edits, onWaking: () => void) => {
    const upload = await whileWaking(() => saveEdits(id, edits), onWaking)
    const ready = await loadReady(upload, false)
    setState(ready)
    return ready
  }, [])

  /** Downloads R's export of the current data (saving first if it was never prepared). */
  const download = useCallback(
    async (ready: Ready, fmt: 'csv' | 'xlsx', filename: string, onWaking: () => void) => {
      let upload = ready.upload
      if (!upload.csv_url) upload = (await save(upload.upload_id, editsOf(upload), onWaking)).upload
      await downloadFile(fmt === 'csv' ? upload.csv_url : upload.xlsx_url, filename)
    },
    [save],
  )

  return { state, send, fromLink, refresh, save, download }
}
