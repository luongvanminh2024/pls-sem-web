// One run from start to result: create the job, hand it to R, poll its status, then load
// result.json. Polling: every 2 s for the first 30 s, then every 5 s (dev/plan.md section 2.1).
// While the network or the gateway is down it keeps retrying and says so, so the user's run is
// not lost to a short cut.
import { ApiError, NetworkError, fetchJson } from '../../shared/api/client'
import { getJob, getResultLink, runJob, type Job } from '../../shared/api/jobs'
import type { ResultDoc } from './result'

const FAST_MS = 2000
const SLOW_MS = 5000
const FAST_FOR_MS = 30000

export interface RunHooks {
  /** False once the user cancelled or left: the loop stops at its next step. */
  alive: () => boolean
  onJob: (job: Job) => void
  onOffline: (offline: boolean) => void
}

/** The job's error code, or a code for why the run stopped. */
export class RunError extends Error {
  readonly code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Runs a job made by `create`; resolves with its result, or null when cancelled. */
export async function runToResult(
  create: () => Promise<Job>,
  hooks: RunHooks,
): Promise<{ job: Job; result: ResultDoc } | null> {
  const { alive, onJob, onOffline } = hooks

  async function call<T>(fn: () => Promise<T>): Promise<T | undefined> {
    for (let delay = 1000; alive(); delay = Math.min(delay * 2, 10000)) {
      try {
        const value = await fn()
        onOffline(false)
        return value
      } catch (err) {
        const transient =
          err instanceof NetworkError ||
          (err instanceof ApiError && [502, 503, 504].includes(err.status))
        if (!transient) throw new RunError(err instanceof ApiError ? err.code : 'unknown')
        onOffline(true)
        await sleep(delay)
      }
    }
    return undefined
  }

  const created = await call(create)
  if (!created) return null
  let job: Job = created
  onJob(job)
  let sending = false
  const dispatch = () => {
    if (sending) return
    sending = true
    void call(() => runJob(job.job_id))
      .then((j) => {
        if (j && alive() && j.status !== 'done') onJob(j)
      })
      .catch(() => undefined) // the polling below reports the outcome
      .finally(() => {
        sending = false
      })
  }
  dispatch()
  const t0 = Date.now()
  while (alive()) {
    await sleep(Date.now() - t0 < FAST_FOR_MS ? FAST_MS : SLOW_MS)
    const next = await call(() => getJob(job.job_id))
    if (!next || !alive()) return null
    job = next
    onJob(job)
    if (job.status === 'done') {
      const link = await call(() => getResultLink(job.job_id))
      const result = link && (await call(() => fetchJson<ResultDoc>(link.url)))
      return result ? { job, result } : null
    }
    if (job.status === 'error' || job.status === 'cancelled')
      throw new RunError(job.error_code || job.status)
    if (job.status === 'queued') dispatch() // R was asleep, busy or went quiet: send again
  }
  return null
}
