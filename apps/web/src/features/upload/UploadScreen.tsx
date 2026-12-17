// M2 "Upload data" (docs/plan.md step 1.1): choose or drop a .xlsx/.csv/.sav file, R reads it,
// and a preview shows the file name, row and column counts and the first rows.
// .csv/.xlsx also get an instant browser preview, clearly labelled as such, until the server's
// (R's) official reading replaces it. Filling empty cells (1.2), clear errors for text columns and large files (1.3) and editing
// (1.4-1.7) come in the next steps.
import { useRef, useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { DataTable } from '../../shared/api/uploads'
import { useUpload } from './useUpload'

const PREVIEW_ROWS = 40
const ACCEPT = '.xlsx,.csv,.sav'

/** Upload screen with the drop zone and the preview table. */
export function UploadScreen() {
  const { t } = useTranslation()
  const { state, send } = useUpload()
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const busy = state.phase === 'working'

  const pick = () => {
    if (!busy) input.current?.click()
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    const file = e.dataTransfer.files[0]
    if (file && !busy) void send(file)
  }

  return (
    <main className="container stack">
      <div className="row">
        <a className="btn ghost" href="#home">
          {t('common.back')}
        </a>
        <h2>{t('upload.title')}</h2>
      </div>
      <div
        className={over ? 'dropzone over' : 'dropzone'}
        role="button"
        tabIndex={0}
        aria-disabled={busy}
        onClick={pick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            pick()
          }
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => {
          setOver(false)
        }}
        onDrop={onDrop}
      >
        <div className="big" aria-hidden="true">
          ⬆
        </div>
        <h3>{t('upload.drop')}</h3>
        <p className="muted">{t('upload.formats')}</p>
        <button type="button" className="btn primary" disabled={busy}>
          {t('upload.pick')}
        </button>
        <input
          ref={input}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void send(file)
          }}
        />
      </div>
      {state.phase === 'working' && (
        <div className="alert info" role="status">
          <span className="ico">⏳</span>
          <div>
            {state.waking
              ? t('run.waking')
              : state.step === 'sending'
                ? t('upload.sending', { name: state.filename })
                : t('upload.reading', { name: state.filename })}
            {state.preview && (
              <>
                <br />
                <b>{t('upload.browserPreviewTitle')}</b> {t('upload.browserPreviewNote')}
              </>
            )}
          </div>
        </div>
      )}
      {state.phase === 'working' && state.preview && (
        <Preview filename={state.filename} table={state.preview} draft />
      )}
      {state.phase === 'error' && (
        <div className="alert err" role="alert">
          <span className="ico">⛔</span>
          <div>
            <b>{t('upload.errTitle')}</b>
            <br />
            {t(`uploadErr.${state.code}`, {
              ...state.params,
              defaultValue: t('uploadErr.unknown', { code: state.code }),
            })}
          </div>
        </div>
      )}
      {state.phase === 'ready' && state.replacedPreview && (
        <div className="alert ok" role="status">
          <span className="ico">✓</span>
          <div>{t('upload.officialReady')}</div>
        </div>
      )}
      {state.phase === 'ready' && <Preview filename={state.upload.filename} table={state.table} />}
    </main>
  )
}

/** File name, counts and the first rows of the table. */
function Preview({
  filename,
  table,
  draft = false,
}: {
  filename: string
  table: DataTable
  /** True for the browser preview: labelled, and shown faded until R's reading arrives. */
  draft?: boolean
}) {
  const { t, i18n } = useTranslation()
  const fmt = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 4 })
  const textCols = table.columns.filter((c) => c.type === 'text').length
  const shown = Math.min(PREVIEW_ROWS, table.n_rows)
  const cell = (v: number | string | null | undefined) =>
    v === null || v === undefined ? '' : typeof v === 'number' ? fmt.format(v) : v

  return (
    <section className={draft ? 'stack draft' : 'stack'} aria-label={filename} aria-busy={draft}>
      <div className="filebar">
        <b>{filename}</b>
        {draft ? (
          <span className="badge amber">{t('upload.browserPreviewBadge')}</span>
        ) : (
          <span className="badge blue">{t('upload.officialBadge')}</span>
        )}
        <span className="badge">{t('upload.rows', { n: table.n_rows })}</span>
        <span className="badge">{t('upload.cols', { n: table.n_cols })}</span>
        {textCols === 0 ? (
          <span className="badge green">{t('upload.allNumeric')}</span>
        ) : (
          <span className="badge amber">{t('upload.textCols', { n: textCols })}</span>
        )}
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">#</th>
              {table.columns.map((c) => (
                <th key={c.name} scope="col" className={c.type === 'text' ? 'txt' : undefined}>
                  {c.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: shown }, (_, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                {table.columns.map((c, j) => (
                  <td key={c.name} className={c.type === 'text' ? 'txt' : undefined}>
                    {cell(table.values[j]?.[i])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">{t('upload.previewFirst', { n: shown, total: table.n_rows })}</p>
    </section>
  )
}
