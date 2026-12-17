// "Edit data" window (docs/plan.md 1.4-1.6, prototype openDataEditor): type numbers into cells,
// delete or add rows, delete or hide columns, undo / redo / restore the original. Edits are a
// list of operations shown at once in the browser; "Save changes" sends them to R, which applies
// them and recomputes the column means used for empty cells.
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { EditOp, Edits } from '../../shared/api/uploads'
import {
  applyEdits,
  mostlyNumeric,
  editedCells,
  gridOf,
  isEdited,
  meansOf,
  nextRowId,
  parseNumber,
  summarize,
} from './edits'
import { errorOf, type Ready } from './useUpload'

const PAGE_ROWS = 50

interface Props {
  ready: Ready
  initial: Edits
  onClose: () => void
  /** Saves through R; rejects with the error to show. */
  onSave: (edits: Edits, onWaking: () => void) => Promise<void>
}

interface Editing {
  row: string
  col: string
  text: string
  bad: boolean
}

/** Modal editor over the table R read from the file plus the user's edits. */
export function DataEditor({ ready, initial, onClose, onSave }: Props) {
  const { t, i18n } = useTranslation()
  const fmt = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 4 })
  const [ops, setOps] = useState<EditOp[]>(initial.ops)
  const [hidden, setHidden] = useState<string[]>(initial.hidden)
  const [undo, setUndo] = useState<EditOp[][]>([])
  const [redo, setRedo] = useState<EditOp[][]>([])
  const [rowSel, setRowSel] = useState<Set<string>>(new Set())
  const [colSel, setColSel] = useState<Set<string>>(new Set())
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [saving, setSaving] = useState<'no' | 'yes' | 'waking'>('no')
  const [error, setError] = useState<{ code: string; params: Record<string, unknown> } | null>(null)

  const source = useMemo(() => gridOf(ready.source), [ready.source])
  const grid = useMemo(() => applyEdits(source, ops), [source, ops])
  const means = useMemo(() => meansOf(ready.official), [ready.official])
  const edited = useMemo(() => editedCells(ops), [ops])
  const counts = summarize(ops)
  const pages = Math.max(1, Math.ceil(grid.rowIds.length / PAGE_ROWS))
  const shownPage = Math.min(page, pages - 1)
  const first = shownPage * PAGE_ROWS
  const rows = grid.rowIds.slice(first, first + PAGE_ROWS)
  const visible = grid.columns.map((c, j) => ({ c, j })).filter(({ c }) => !hidden.includes(c.name))
  const hiddenNow = hidden.filter((h) => grid.columns.some((c) => c.name === h))
  const changed = JSON.stringify(ops) !== JSON.stringify(initial.ops)
  // Text columns that are mostly numbers: their non-number cells are shown in red (1.3, 1.4).
  const mostlyNumbers = useMemo(() => new Set(mostlyNumeric(grid)), [grid])
  const busy = saving !== 'no'

  const apply = (next: EditOp[]) => {
    setUndo((u) => [...u, ops])
    setRedo([])
    setOps(next)
    setError(null)
  }
  const push = (op: EditOp) => {
    apply([...ops, op])
  }

  const startEdit = (row: string, col: string, value: number | string | null) => {
    if (busy) return
    setEditing({ row, col, text: value === null ? '' : String(value), bad: false })
  }
  const commitEdit = () => {
    if (!editing) return
    const text = editing.text.trim()
    const value = parseNumber(text)
    if (text !== '' && value === null) {
      setEditing({ ...editing, bad: true })
      return
    }
    const j = grid.columns.findIndex((c) => c.name === editing.col)
    const i = grid.rowIds.indexOf(editing.row)
    const before = grid.values[j]?.[i] ?? null
    const same = before === value || (typeof before === 'string' && parseNumber(before) === value)
    if (!same) push({ op: 'set', row: editing.row, col: editing.col, value })
    setEditing(null)
  }

  const deleteRows = () => {
    push({ op: 'delete_rows', rows: grid.rowIds.filter((id) => rowSel.has(id)) })
    setRowSel(new Set())
  }
  const addRow = () => {
    push({ op: 'add_row', row: nextRowId(ops), values: {} })
    setPage(Math.floor(grid.rowIds.length / PAGE_ROWS))
  }
  const deleteCols = () => {
    const cols = grid.columns.map((c) => c.name).filter((n) => colSel.has(n))
    push({ op: 'delete_cols', cols })
    setHidden(hidden.filter((h) => !colSel.has(h)))
    setColSel(new Set())
  }
  const hideCols = () => {
    setHidden([...hidden, ...[...colSel].filter((n) => !hidden.includes(n))])
    setColSel(new Set())
  }
  const showCol = (value: string) => {
    if (value === '*') setHidden([])
    else if (value) setHidden(hidden.filter((h) => h !== value))
  }
  const doUndo = () => {
    const prev = undo.at(-1)
    if (!prev) return
    setRedo((r) => [...r, ops])
    setUndo(undo.slice(0, -1))
    setOps(prev)
  }
  const doRedo = () => {
    const next = redo.at(-1)
    if (!next) return
    setUndo((u) => [...u, ops])
    setRedo(redo.slice(0, -1))
    setOps(next)
  }
  const reset = () => {
    if (window.confirm(t('edit.resetConfirm'))) {
      apply([])
      setRowSel(new Set())
      setColSel(new Set())
    }
  }
  const save = async () => {
    setSaving('yes')
    setError(null)
    try {
      await onSave({ ops, hidden: hiddenNow }, () => {
        setSaving('waking')
      })
    } catch (err) {
      setError(errorOf(err))
      setSaving('no')
    }
  }

  const toggle = (set: Set<string>, key: string, on: boolean) => {
    const next = new Set(set)
    if (on) next.add(key)
    else next.delete(key)
    return next
  }

  return (
    <div className="overlay" role="presentation">
      <div
        className="modal wide editor-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ed-title"
      >
        <div className="modal-head">
          <h2 id="ed-title">{t('edit.title')}</h2>
          <span className="spacer" />
          <button
            type="button"
            className="btn ghost"
            onClick={onClose}
            aria-label={t('common.close')}
          >
            ✕
          </button>
        </div>
        <div className="modal-body stack">
          <p className="muted small">{t('edit.sub', { n: grid.rowIds.length })}</p>
          <div className="row wrap">
            <button type="button" className="btn sm" onClick={addRow} disabled={busy}>
              {t('edit.add')}
            </button>
            <button
              type="button"
              className="btn sm danger"
              onClick={deleteRows}
              disabled={busy || rowSel.size === 0}
            >
              {t('edit.del')}
            </button>
            <button
              type="button"
              className="btn sm danger"
              onClick={deleteCols}
              disabled={busy || colSel.size === 0}
            >
              {t('edit.delCol')}
            </button>
            <button
              type="button"
              className="btn sm"
              onClick={hideCols}
              disabled={busy || colSel.size === 0}
            >
              {t('edit.hideCol')}
            </button>
            <select
              className="input sm"
              value=""
              disabled={hiddenNow.length === 0}
              onChange={(e) => {
                showCol(e.target.value)
              }}
              aria-label={t('edit.hiddenN', { n: hiddenNow.length })}
            >
              <option value="">{t('edit.hiddenN', { n: hiddenNow.length })}</option>
              {hiddenNow.map((c) => (
                <option key={c} value={c}>
                  {t('edit.showCol', { c })}
                </option>
              ))}
              {hiddenNow.length > 0 && <option value="*">{t('edit.showAll')}</option>}
            </select>
            <span className="spacer" />
            <button
              type="button"
              className="btn sm"
              onClick={doUndo}
              disabled={busy || undo.length === 0}
            >
              {t('edit.undo')}
            </button>
            <button
              type="button"
              className="btn sm"
              onClick={doRedo}
              disabled={busy || redo.length === 0}
            >
              {t('edit.redo')}
            </button>
            <button
              type="button"
              className="btn sm"
              onClick={reset}
              disabled={busy || ops.length === 0}
            >
              {t('edit.reset')}
            </button>
          </div>
          {editing?.bad && (
            <div className="alert err" role="alert">
              <span className="ico">⛔</span>
              <div>
                <b>{t('edit.bad')}</b> {t('edit.badHint')}
              </div>
            </div>
          )}
          <div className="table-wrap data-edit">
            <table className="data">
              <thead>
                <tr>
                  <th scope="col" className="pick">
                    <input
                      type="checkbox"
                      aria-label={t('edit.pickPage')}
                      checked={rows.length > 0 && rows.every((id) => rowSel.has(id))}
                      onChange={(e) => {
                        const next = new Set(rowSel)
                        rows.forEach((id) => (e.target.checked ? next.add(id) : next.delete(id)))
                        setRowSel(next)
                      }}
                    />
                  </th>
                  <th scope="col">#</th>
                  {visible.map(({ c }) => (
                    <th
                      key={c.name}
                      scope="col"
                      className={[
                        c.type === 'text' ? 'txt' : '',
                        colSel.has(c.name) ? 'col-picked' : '',
                      ].join(' ')}
                    >
                      <label className="colpick">
                        <input
                          type="checkbox"
                          checked={colSel.has(c.name)}
                          onChange={(e) => {
                            setColSel(toggle(colSel, c.name, e.target.checked))
                          }}
                        />
                        {c.name}
                      </label>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((id) => {
                  const i = grid.rowIds.indexOf(id)
                  return (
                    <tr key={id}>
                      <td className="pick">
                        <input
                          type="checkbox"
                          aria-label={t('edit.pickRow', { row: id })}
                          checked={rowSel.has(id)}
                          onChange={(e) => {
                            setRowSel(toggle(rowSel, id, e.target.checked))
                          }}
                        />
                      </td>
                      <td className="rowid">
                        {id.startsWith('n') ? t('edit.newRow', { n: id.slice(1) }) : id}
                      </td>
                      {visible.map(({ c, j }) => {
                        const v = grid.values[j]?.[i] ?? null
                        const mean = means.get(c.name)
                        const open = editing && editing.row === id && editing.col === c.name
                        const imputed =
                          v === null && c.type === 'numeric' && mean !== null && mean !== undefined
                        const notNumber =
                          mostlyNumbers.has(c.name) &&
                          typeof v === 'string' &&
                          parseNumber(v) === null
                        const cls = [
                          c.type === 'text' ? 'txt' : '',
                          open && editing.bad ? 'flag-red' : notNumber ? 'flag-red' : '',
                          isEdited(edited, id, c.name) ? 'edited' : imputed ? 'imputed' : '',
                        ].join(' ')
                        return (
                          <td
                            key={c.name}
                            className={cls}
                            title={imputed ? t('upload.cellTip') : undefined}
                            onClick={() => {
                              if (!open) startEdit(id, c.name, v)
                            }}
                          >
                            {open ? (
                              <input
                                className="cell-input"
                                autoFocus
                                inputMode="decimal"
                                aria-invalid={editing.bad}
                                value={editing.text}
                                onChange={(e) => {
                                  setEditing({ ...editing, text: e.target.value, bad: false })
                                }}
                                onBlur={commitEdit}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitEdit()
                                  if (e.key === 'Escape') setEditing(null)
                                }}
                              />
                            ) : v === null ? (
                              imputed ? (
                                fmt.format(mean)
                              ) : (
                                ''
                              )
                            ) : typeof v === 'number' ? (
                              fmt.format(v)
                            ) : (
                              v
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="row wrap small">
            <span className="badge blue">
              {ops.length ? t('edit.summary', counts) : t('edit.none')}
            </span>
            {pages > 1 && (
              <span className="row pager">
                <button
                  type="button"
                  className="btn sm ghost"
                  disabled={shownPage === 0}
                  onClick={() => {
                    setPage(shownPage - 1)
                  }}
                >
                  {t('edit.prev')}
                </button>
                <span>{t('edit.page', { p: shownPage + 1, n: pages })}</span>
                <button
                  type="button"
                  className="btn sm ghost"
                  disabled={shownPage >= pages - 1}
                  onClick={() => {
                    setPage(shownPage + 1)
                  }}
                >
                  {t('edit.next')}
                </button>
              </span>
            )}
            <span className="spacer" />
            <span className="muted">{t('edit.legend')}</span>
          </div>
          {changed && !busy && (
            <div className="alert info">
              <span className="ico">ℹ</span>
              <div>{t('edit.unsaved')}</div>
            </div>
          )}
          {busy && (
            <div className="alert info" role="status">
              <span className="ico">⏳</span>
              <div>{saving === 'waking' ? t('run.waking') : t('upload.saving')}</div>
            </div>
          )}
          {error && (
            <div className="alert err" role="alert">
              <span className="ico">⛔</span>
              <div>
                {t(`uploadErr.${error.code}`, {
                  ...error.params,
                  defaultValue: t('uploadErr.unknown', { code: error.code }),
                })}
              </div>
            </div>
          )}
        </div>
        <div className="modal-foot">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => void save()}
            disabled={busy || Boolean(editing?.bad)}
          >
            {t('edit.save')}
          </button>
        </div>
      </div>
    </div>
  )
}
