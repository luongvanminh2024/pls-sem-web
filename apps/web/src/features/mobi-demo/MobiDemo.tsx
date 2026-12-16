// Temporary panel (step D0.12): runs the built-in mobi sample end to end and shows the path
// coefficients. Replaced by the real model editor and result tabs in D2-D3.
import { useTranslation } from 'react-i18next'
import { useSampleRun } from './useSampleRun'

/** "Run mobi sample" button, progress bar, and the path coefficient table. */
export function MobiDemo() {
  const { t, i18n } = useTranslation()
  const { state, offline, start } = useSampleRun()
  const busy = state.phase === 'working'
  const job = state.phase === 'working' || state.phase === 'done' ? state.job : null
  const progress = job?.progress ?? 0
  const fmt = new Intl.NumberFormat(i18n.resolvedLanguage, {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  })

  let message = ''
  if (state.phase === 'working') {
    if (job?.notice === 'engine_starting') message = t('run.waking')
    else if (job?.notice === 'engine_busy') message = t('demo.busy')
    else if (job?.notice === 'resending') message = t('demo.resending')
    else if (job && (job.status === 'running' || job.status === 'dispatched'))
      message = t('demo.running', { n: progress })
    else message = t('demo.queued')
  } else if (state.phase === 'done') {
    message = t('demo.done', { backend: state.job.backend })
  } else if (state.phase === 'error') {
    message = t('demo.error', { code: state.code })
  }

  return (
    <section className="demo" aria-labelledby="demo-title">
      <h2 id="demo-title">{t('demo.title')}</h2>
      <p className="demo-note">{t('demo.note')}</p>
      {offline && (
        <div className="offline-banner" role="status">
          {t('net.offline')}
        </div>
      )}
      <button
        type="button"
        className="demo-run"
        disabled={busy}
        onClick={() => {
          void start()
        }}
      >
        {state.phase === 'idle' ? t('demo.runMobi') : t('demo.rerun')}
      </button>
      {state.phase !== 'idle' && (
        <>
          <progress
            className="demo-progress"
            max={100}
            value={state.phase === 'done' ? 100 : progress}
          />
          <p className="demo-status" role="status">
            {message}
          </p>
          {state.phase === 'working' && job?.notice === 'engine_starting' && (
            <p className="demo-note">{t('run.wakingSub')}</p>
          )}
        </>
      )}
      {state.phase === 'done' && (
        <table className="demo-table">
          <caption>{t('basic.paths')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('col.path')}</th>
              <th scope="col">{t('col.coef')}</th>
            </tr>
          </thead>
          <tbody>
            {state.rows.map(([path, coef]) => (
              <tr key={path}>
                <td>{path}</td>
                <td className="num">{fmt.format(coef)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
