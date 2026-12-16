// Drives one sample run: create the job, hand it to R, poll its status, then load the result.
// Polling: every 2 s for the first 30 s, then every 5 s (dev/plan.md section 2.1).
// While offline it keeps retrying and reports `offline`, so the page never loses its state.
import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, NetworkError, fetchJson } from '../../shared/api/client'
import { createSampleJob, getJob, getResultLink, runJob, type Job } from '../../shared/api/jobs'

/** Path coefficient rows as R writes them: [label, value]. */
export type PathRow = [string, number]

interface ResultDoc {
  blocks: { id: string; rows?: unknown[][] }[]
}

export type RunState =
  | { phase: 'idle' }
  | { phase: 'working'; job: Job | null }
  | { phase: 'done'; job: Job; rows: PathRow[] }
  | { phase: 'error'; code: string }

const FAST_MS = 2000
const SLOW_MS = 5000
const FAST_FOR_MS = 30000

function pathRows(doc: ResultDoc): PathRow[] {
  const block = doc.blocks.find((b) => b.id === 'path_coefficients')
  return (block?.rows ?? []).map((r) => [String(r[0]), Number(r[1])])
}

/** Hook used by the temporary "Run mobi sample" panel. */
export function useSampleRun() {
  const [state, setState] = useState<RunState>({ phase: 'idle' })
  const [offline, setOffline] = useState(false)
  const runId = useRef(0)

  useEffect(
    () => () => {
      runId.current += 1 // stop any loop when the page goes away
    },
    [],
  )

  const start = useCallback(async () => {
    const id = ++runId.current
    const alive = () => runId.current === id
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
    setState({ phase: 'working', job: null })

    // Every call is retried while the network or the server is unreachable (offline, 502-504
    // from a proxy or gateway); other HTTP errors end the run.
    async function call<T>(fn: () => Promise<T>): Promise<T | undefined> {
      for (let delay = 1000; alive(); delay = Math.min(delay * 2, 10000)) {
        try {
          const value = await fn()
          setOffline(false)
          return value
        } catch (err) {
          const transient =
            err instanceof NetworkError ||
            (err instanceof ApiError && [502, 503, 504].includes(err.status))
          if (!transient) throw err
          setOffline(true)
          await sleep(delay)
        }
      }
      return undefined
    }

    try {
      const created = await call(createSampleJob)
      if (!created) return
      let job: Job = created
      setState({ phase: 'working', job })
      let running = false
      const dispatch = () => {
        if (running) return
        running = true
        void call(() => runJob(job.job_id))
          .then((j) => {
            if (j && alive() && j.status !== 'done') setState({ phase: 'working', job: j })
          })
          .catch(() => undefined) // the polling below reports the outcome
          .finally(() => {
            running = false
          })
      }
      dispatch()
      const t0 = Date.now()
      while (alive()) {
        await sleep(Date.now() - t0 < FAST_FOR_MS ? FAST_MS : SLOW_MS)
        const next = await call(() => getJob(job.job_id))
        if (!next || !alive()) return
        job = next
        if (job.status === 'done') {
          const link = await call(() => getResultLink(job.job_id))
          const doc = link && (await call(() => fetchJson<ResultDoc>(link.url)))
          if (doc && alive()) setState({ phase: 'done', job, rows: pathRows(doc) })
          return
        }
        if (job.status === 'error' || job.status === 'cancelled') {
          setState({ phase: 'error', code: job.error_code || job.status })
          return
        }
        if (job.status === 'queued') dispatch() // R was asleep, busy or went quiet: send again
        setState({ phase: 'working', job })
      }
    } catch (err) {
      if (alive())
        setState({ phase: 'error', code: err instanceof ApiError ? err.code : 'unknown' })
    }
  }, [])

  return { state, offline, start }
}
