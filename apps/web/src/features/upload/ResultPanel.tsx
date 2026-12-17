// What the screen shows once R has read the data (docs/plan.md D1):
// 1.2 empty cells filled with R's column mean (orange) and their list;
// 1.3 columns that are not numbers, with the first cell to fix;
// 1.4-1.6 the "Edit data" window; 1.7 downloads of the edited data as CSV or Excel;
// 1.12 text columns that are answers by category (gender, income…) are kept as "category
// columns" (information, not an error), e-mail / timestamp columns are hidden at first, and
// the descriptive statistics card.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Edits } from '../../shared/api/uploads'
import { DataEditor } from './DataEditor'
import { DescriptiveStats } from './DescriptiveStats'
import { gridOf, imputedCells, meansOf, mostlyNumeric, summarize, unmatchedRenames } from './edits'
import { Preview } from './Preview'
import { errorOf, shownEdits, type Ready } from './useUpload'

const LIST_MAX = 200

interface Props {
  ready: Ready
  save: (id: string, edits: Edits, onWaking: () => void) => Promise<Ready>
  download: (
    ready: Ready,
    fmt: 'csv' | 'xlsx',
    filename: string,
    onWaking: () => void,
  ) => Promise<void>
  refresh: (id: string, onWaking: () => void) => Promise<Ready>
}

/** File bar, notes, preview table, editor and downloads for a ready upload. */
export function ResultPanel({ ready, save, download, refresh }: Props) {
  const { t, i18n } = useTranslation()
  const fmt = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 4 })
  const [editing, setEditing] = useState(false)
  const [showCells, setShowCells] = useState(false)
  const [saved, setSaved] = useState(false)
  const [dl, setDl] = useState<{ busy: boolean; waking: boolean; code?: string }>({
    busy: false,
    waking: false,
  })
  const { upload, official } = ready
  const edits = shownEdits(upload, official)
  const grid = gridOf(official)
  const cells = imputedCells(grid, meansOf(official))
  const imputedCols = new Set(cells.map((c) => c.col)).size
  // Text columns that are mostly numbers have a few cells to fix; the rest are category
  // columns. Hidden columns are left out of both notes.
  const almostNumeric = new Set(mostlyNumeric(grid))
  const visibleText = official.columns.filter(
    (c) => c.type === 'text' && !edits.hidden.includes(c.name),
  )
  const textCols = visibleText.filter((c) => almostNumeric.has(c.name))
  const catCols = visibleText.filter((c) => !almostNumeric.has(c.name))
  const autoHidden = upload.prepared_url
    ? []
    : official.columns.filter((c) => c.hint).map((c) => c.name)
  const counts = summarize(edits.ops)
  const lostCodes = unmatchedRenames(gridOf(ready.source), edits.ops)
  const base = upload.filename.replace(/\.[^.]+$/, '')
  const [re, setRe] = useState<{
    busy: boolean
    waking: boolean
    code?: string
    before?: number
    after?: number
  }>({ busy: false, waking: false })
  const provider = upload.source_url.includes('docs.google.com')
    ? t('upload.provGs')
    : t('upload.provMs')

  const onRefresh = async () => {
    const before = official.n_rows
    setSaved(false)
    setRe({ busy: true, waking: false })
    try {
      const next = await refresh(upload.upload_id, () => {
        setRe({ busy: true, waking: true })
      })
      setRe({ busy: false, waking: false, before, after: next.official.n_rows })
    } catch (err) {
      setRe({ busy: false, waking: false, code: errorOf(err).code })
    }
  }

  const onDownload = async (format: 'csv' | 'xlsx') => {
    setDl({ busy: true, waking: false })
    // File name ends with today's date, dd_mm_yyyy (user request 17-12-2026).
    const now = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const date = `${pad(now.getDate())}_${pad(now.getMonth() + 1)}_${String(now.getFullYear())}`
    try {
      await download(
        ready,
        format,
        `${t('upload.exportName', { name: base, date })}.${format}`,
        () => {
          setDl({ busy: true, waking: true })
        },
      )
      setDl({ busy: false, waking: false })
    } catch (err) {
      setDl({ busy: false, waking: false, code: errorOf(err).code })
    }
  }

  return (
    <div className="stack">
      {saved && (
        <div className="alert ok" role="status">
          <span className="ico">✓</span>
          <div>{t('upload.savedNote')}</div>
        </div>
      )}
      {re.busy && (
        <div className="alert info" role="status">
          <span className="ico">⏳</span>
          <div>{re.waking ? t('run.waking') : t('upload.refreshing')}</div>
        </div>
      )}
      {re.after !== undefined && (
        <div className="alert ok" role="status">
          <span className="ico">✓</span>
          <div>
            {t('upload.refreshed', { before: re.before ?? 0, after: re.after })}
            {edits.ops.length > 0 && <> {t('upload.refreshedEdits')}</>}
          </div>
        </div>
      )}
      {re.code && (
        <div className="alert err" role="alert">
          <span className="ico">⛔</span>
          <div>
            <b>{t('upload.linkErrT')}</b>
            <br />
            {t(`uploadErr.${re.code}`, { defaultValue: t('uploadErr.unknown', { code: re.code }) })}
          </div>
        </div>
      )}
      {textCols.length > 0 && (
        <div className="alert warn">
          <span className="ico">⚠</span>
          <div>
            <b>{t('upload.textColsTitle', { n: textCols.length })}</b>
            <ul className="imputed-list">
              {textCols.slice(0, 8).map((c) => (
                <li key={c.name}>
                  {c.first_text_row
                    ? t('upload.textColLine', {
                        col: c.name,
                        row: c.first_text_row,
                        value: c.first_text_value ?? '',
                      })
                    : t('upload.textColEmpty', { col: c.name })}
                </li>
              ))}
              {textCols.length > 8 && <li>{t('upload.andMore', { n: textCols.length - 8 })}</li>}
            </ul>
            {t('upload.textColsHelp')}
          </div>
        </div>
      )}
      {lostCodes.length > 0 && (
        <div className="alert warn">
          <span className="ico">⚠</span>
          <div>
            <b>{t('upload.lostCodesTitle', { n: lostCodes.length })}</b>
            <ul className="imputed-list">
              {lostCodes.slice(0, 8).map((r) => (
                <li key={`${r.from}:${r.to}`}>
                  {t('edit.renameLine', { from: r.from, to: r.to })}
                </li>
              ))}
              {lostCodes.length > 8 && <li>{t('upload.andMore', { n: lostCodes.length - 8 })}</li>}
            </ul>
            {t('upload.lostCodesHelp')}
          </div>
        </div>
      )}
      {catCols.length > 0 && (
        <div className="alert info">
          <span className="ico">ℹ</span>
          <div>
            <b>{t('upload.catColsTitle', { n: catCols.length })}</b>{' '}
            {catCols
              .slice(0, 12)
              .map((c) => c.name)
              .join(', ')}
            {catCols.length > 12 && <> {t('upload.andMore', { n: catCols.length - 12 })}</>}
            <br />
            {t('upload.catColsHelp')}
          </div>
        </div>
      )}
      {autoHidden.length > 0 && (
        <div className="alert info">
          <span className="ico">👁</span>
          <div>{t('upload.autoHidden', { n: autoHidden.length, cols: autoHidden.join(', ') })}</div>
        </div>
      )}
      {cells.length > 0 && (
        <div className="alert warn">
          <span className="ico">⚠</span>
          <div>
            {t('upload.imputed', { n: cells.length, c: imputedCols })}{' '}
            <button
              type="button"
              className="linklike"
              aria-expanded={showCells}
              onClick={() => {
                setShowCells(!showCells)
              }}
            >
              {t('upload.seeCells')}
            </button>
            {showCells && (
              <ul className="imputed-list">
                {cells.slice(0, LIST_MAX).map((c) => (
                  <li key={`${c.row}:${c.col}`}>
                    {t('upload.cellLine', { col: c.col, row: c.row, v: fmt.format(c.value) })}
                  </li>
                ))}
                {cells.length > LIST_MAX && (
                  <li>{t('upload.andMore', { n: cells.length - LIST_MAX })}</li>
                )}
              </ul>
            )}
          </div>
        </div>
      )}
      <Preview
        filename={upload.filename}
        table={official}
        edits={edits}
        extra={
          <>
            {edits.ops.length > 0 && (
              <span className="badge blue">{t('edit.summary', counts)}</span>
            )}
            {upload.source_url && (
              <>
                <span className="badge blue" title={upload.source_url}>
                  {t('upload.src', { p: provider })}
                </span>
                <span className="spacer" />
                <button
                  type="button"
                  className="btn sm"
                  disabled={re.busy}
                  onClick={() => void onRefresh()}
                >
                  {t('upload.relink')}
                </button>
              </>
            )}
          </>
        }
      />
      <div className="row wrap">
        <a className="btn primary lg" href={`#editor/${upload.upload_id}`}>
          {t('upload.next')}
        </a>
        <button
          type="button"
          className="btn lg"
          onClick={() => {
            setSaved(false)
            setEditing(true)
          }}
        >
          {t('editor.editData')}
        </button>
        <span className="spacer" />
        <span className="muted small">{t('upload.dlNote')}</span>
        <button
          type="button"
          className="btn"
          disabled={dl.busy}
          onClick={() => void onDownload('csv')}
        >
          {t('upload.dlCsv')}
        </button>
        <button
          type="button"
          className="btn"
          disabled={dl.busy}
          onClick={() => void onDownload('xlsx')}
        >
          {t('upload.dlXlsx')}
        </button>
      </div>
      {dl.busy && (
        <div className="alert info" role="status">
          <span className="ico">⏳</span>
          <div>{dl.waking ? t('run.waking') : t('upload.preparingFile')}</div>
        </div>
      )}
      {dl.code && (
        <div className="alert err" role="alert">
          <span className="ico">⛔</span>
          <div>
            {t(`uploadErr.${dl.code}`, { defaultValue: t('uploadErr.unknown', { code: dl.code }) })}
          </div>
        </div>
      )}
      {official.stats && <DescriptiveStats stats={official.stats} hidden={edits.hidden} />}
      {editing && (
        <DataEditor
          ready={ready}
          initial={edits}
          onClose={() => {
            setEditing(false)
          }}
          onSave={async (next, onWaking) => {
            await save(upload.upload_id, next, onWaking)
            setEditing(false)
            setSaved(true)
          }}
        />
      )}
    </div>
  )
}
