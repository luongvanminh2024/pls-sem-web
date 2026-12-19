// "Running the model" dialog (prototype runModal): spinner, what is happening now, a progress bar
// and Cancel. Sends the drawing and the data source to Django, waits for R, keeps the run in the
// browser and opens the results screen.
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { createModelJob, type Job } from '../../shared/api/jobs'
import type { Doc } from '../editor/model'
import { SAMPLE_ID } from '../editor/source'
import { useEditor } from '../editor/store'
import { saveRun } from './result'
import { RunError, runToResult } from './runJob'
import './results.css'

export function RunDialog({
  doc,
  dataKey,
  name,
  data,
  onClose,
}: {
  doc: Doc
  /** Upload id, or "mobi" for the sample. */
  dataKey: string
  name: string
  /** dataStamp of the data edits this run uses. */
  data: string
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [job, setJob] = useState<Job | null>(null)
  const [offline, setOffline] = useState(false)
  const [error, setError] = useState('')
  const live = useRef(true)

  useEffect(() => {
    live.current = true
    const snapshot = structuredClone(doc)
    const body = dataKey === SAMPLE_ID ? { sample: 'mobi' as const } : { upload_id: dataKey }
    runToResult(() => createModelJob({ ...body, model: snapshot.model }), {
      alive: () => live.current,
      onJob: setJob,
      onOffline: setOffline,
    })
      .then((done) => {
        if (!done || !live.current) return
        saveRun({
          jobId: done.job.job_id,
          key: dataKey,
          name,
          doc: snapshot,
          result: done.result,
          at: Date.now(),
          data,
        })
        window.location.hash = `#results/${done.job.job_id}`
      })
      .catch((err: unknown) => {
        if (live.current) setError(err instanceof RunError ? err.code : 'unknown')
      })
    return () => {
      live.current = false
    }
    // One run per dialog: the drawing is copied when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const cancel = () => {
    live.current = false
    useEditor.getState().say(t('toast.cancelled'))
    onClose()
  }

  const waking = job?.notice === 'engine_starting'
  let phase = t('run.sending')
  let sub = t('run.sendingSub')
  if (waking) {
    phase = t('run.waking')
    sub = t('run.wakingSub')
  } else if (job?.notice === 'engine_busy') {
    phase = t('run.busy')
  } else if (job?.notice === 'resending') {
    phase = t('run.resending')
  } else if (job && job.status !== 'queued') {
    phase = t('run.basic')
    sub = t('run.basicSub')
  }

  return (
    <div className="overlay">
      <div className="modal run-modal" role="dialog" aria-modal="true" aria-labelledby="run-title">
        <div className="modal-head">
          <h2 id="run-title">{t('run.title')}</h2>
        </div>
        <div className="modal-body stack">
          {error ? (
            <p className="run-error" role="alert">
              {t('run.failed', { code: error })}
            </p>
          ) : (
            <>
              <div className="row">
                <div className="spinner" aria-hidden="true" />
                <b role="status">{phase}</b>
              </div>
              <p className="muted small">{sub}</p>
              <div className="progress">
                <div style={{ width: `${String(job?.progress ?? 0)}%` }} />
              </div>
              {offline && (
                <p className="offline-banner" role="status">
                  {t('net.offline')}
                </p>
              )}
            </>
          )}
        </div>
        <div className="modal-foot">
          <button type="button" className="btn" onClick={error ? onClose : cancel}>
            {error ? t('common.close') : t('common.cancel')}
          </button>
        </div>
      </div>
    </div>
  )
}
