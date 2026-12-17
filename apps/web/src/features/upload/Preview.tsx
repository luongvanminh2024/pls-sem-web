// Table preview of an upload: file name, counts, and the first rows. Empty cells of numeric
// columns show R's column mean in orange (1.2); cells the user typed show in blue (1.4).
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { DataTable, Edits } from '../../shared/api/uploads'
import { editedCells, gridOf, isEdited } from './edits'

const PREVIEW_ROWS = 40

interface Props {
  filename: string
  table: DataTable
  /** True for the browser preview: labelled, and shown faded until R's reading arrives. */
  draft?: boolean
  edits?: Edits
  /** Extra badges or buttons at the end of the file bar. */
  extra?: ReactNode
}

/** File bar and the first rows of a table. */
export function Preview({ filename, table, draft = false, edits, extra }: Props) {
  const { t, i18n } = useTranslation()
  const fmt = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 4 })
  const grid = gridOf(table)
  const edited = editedCells(edits?.ops ?? [])
  const hidden = new Set(edits?.hidden ?? [])
  const cols = grid.columns.map((c, j) => ({ c, j })).filter(({ c }) => !hidden.has(c.name))
  const textCols = table.columns.filter((c) => c.type === 'text').length
  const shown = Math.min(PREVIEW_ROWS, table.n_rows)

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
        {hidden.size > 0 && <span className="badge">{t('edit.hiddenN', { n: hidden.size })}</span>}
        {extra}
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">#</th>
              {cols.map(({ c }) => (
                <th key={c.name} scope="col" className={c.type === 'text' ? 'txt' : undefined}>
                  {c.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.rowIds.slice(0, shown).map((id, i) => (
              <tr key={id}>
                <td className="rowid">
                  {id.startsWith('n') ? t('edit.newRow', { n: id.slice(1) }) : id}
                </td>
                {cols.map(({ c, j }) => {
                  const v = grid.values[j]?.[i] ?? null
                  const mean = table.means?.[j] ?? null
                  const imputed = v === null && c.type === 'numeric' && mean !== null
                  const cls = [
                    c.type === 'text' ? 'txt' : '',
                    isEdited(edited, id, c.name) ? 'edited' : imputed ? 'imputed' : '',
                  ].join(' ')
                  return (
                    <td
                      key={c.name}
                      className={cls}
                      title={imputed ? t('upload.cellTip') : undefined}
                    >
                      {imputed
                        ? fmt.format(mean)
                        : typeof v === 'number'
                          ? fmt.format(v)
                          : (v ?? '')}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">
        {t('upload.previewFirst', { n: shown, total: table.n_rows })}
        {!draft && <> {t('upload.legend')}</>}
      </p>
    </section>
  )
}
