// Yellow box selected (2.12): its data column in the properties panel, read-only first; "Edit
// data" lets the user type numbers (Enter goes to the next row), "Done" saves the changes through
// R like the data editor. Mean-filled cells are marked, typed cells are tinted blue. The mean shown
// is R's (data_table.means); nothing statistical is computed here.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { saveEdits, type EditOp } from '../../shared/api/uploads'
import {
  applyEdits,
  checkRenames,
  editedCells,
  gridOf,
  imputedCells,
  isEdited,
  meansOf,
  parseNumber,
} from '../upload/edits'
import { errorOf, shownEdits, whileWaking } from '../upload/useUpload'
import { renameColumns } from './actions'
import type { EditorSource } from './source'
import { useEditor } from './store'

const fmt2 = (n: number) => n.toFixed(2)

export function ColumnData(props: {
  source: EditorSource
  col: string
  onSaved: () => Promise<void>
  onOpenFull?: () => void
}) {
  const { t } = useTranslation()
  const { source, col, onSaved, onOpenFull } = props
  const ready = source.ready
  const [editing, setEditing] = useState(false)
  const [typed, setTyped] = useState<Map<string, string>>(new Map())
  const [busy, setBusy] = useState<'no' | 'saving' | 'waking'>('no')
  const [error, setError] = useState<string | null>(null)
  // Column code (double-click a yellow box, or ✎ next to the name).
  const [code, setCode] = useState<string | null>(null)
  const [codeBad, setCodeBad] = useState<string | null>(null)
  const codeInput = useRef<HTMLInputElement>(null)
  const asked = useEditor((s) => s.renamingCol)
  useEffect(() => {
    if (asked !== col) return
    useEditor.getState().setRenamingCol(null)
    if (!ready) {
      useEditor.getState().say(t('props.codeSample'))
      return
    }
    window.setTimeout(() => {
      setCode(col)
      setCodeBad(null)
    }, 0)
  }, [asked, col, ready, t])
  useEffect(() => {
    if (code !== null) codeInput.current?.select()
  }, [code === null]) // eslint-disable-line react-hooks/exhaustive-deps

  const view = useMemo(() => {
    if (!ready) return null
    const edits = shownEdits(ready.upload, ready.official)
    const grid = applyEdits(gridOf(ready.source), edits.ops)
    const j = grid.columns.findIndex((c) => c.name === col)
    if (j < 0) return null
    const means = meansOf(ready.official)
    const imputed = new Set(
      imputedCells(grid, means)
        .filter((c) => c.col === col)
        .map((c) => c.row),
    )
    const values = grid.values[j] ?? []
    const nums = values.filter((v): v is number => typeof v === 'number')
    return {
      edits,
      rows: grid.rowIds.map((id, i) => ({ id, value: values[i] ?? null })),
      edited: editedCells(edits.ops),
      imputed,
      mean: means.get(col) ?? null,
      min: nums.length ? Math.min(...nums) : null,
      max: nums.length ? Math.max(...nums) : null,
    }
  }, [ready, col])

  if (!ready || !view) {
    return <p className="muted small">{t('props.indNoData')}</p>
  }

  const saveCode = async () => {
    if (code === null) return
    const to = code.trim()
    if (to === col) {
      setCode(null)
      return
    }
    const renames = [{ from: col, to }]
    const columns = applyEdits(gridOf(ready.source), view.edits.ops).columns
    const why = checkRenames(
      columns.map((c) => c.name),
      renames,
    )
    if (why) {
      setCodeBad(t(why.key, why.params))
      return
    }
    setBusy('saving')
    try {
      const next = {
        ops: [...view.edits.ops, { op: 'rename' as const, renames }],
        hidden: view.edits.hidden,
      }
      await whileWaking(
        () => saveEdits(source.key, next),
        () => {
          setBusy('waking')
        },
      )
      useEditor.getState().run((d) => {
        renameColumns(d, new Map([[col, to]]))
      })
      const owner = useEditor.getState().sel[0]?.split('/')[0]
      if (owner) useEditor.getState().select([`${owner}/${to}`])
      await onSaved()
      useEditor.getState().say(t('props.codeSaved', { from: col, to }))
      setCode(null)
    } catch (err) {
      const e = errorOf(err)
      setCodeBad(
        t(`uploadErr.${e.code}`, { defaultValue: t('uploadErr.unknown', { code: e.code }) }),
      )
    } finally {
      setBusy('no')
    }
  }

  const bad = (text: string) => text.trim() === '' || parseNumber(text) === null

  const done = async () => {
    const ops: EditOp[] = []
    for (const r of view.rows) {
      const text = typed.get(r.id)
      if (text === undefined || bad(text)) continue
      const value = parseNumber(text)
      if (value !== r.value) ops.push({ op: 'set', row: r.id, col, value })
    }
    if (!ops.length) {
      setEditing(false)
      setTyped(new Map())
      return
    }
    setBusy('saving')
    setError(null)
    try {
      const next = { ops: [...view.edits.ops, ...ops], hidden: view.edits.hidden }
      await whileWaking(
        () => saveEdits(source.key, next),
        () => {
          setBusy('waking')
        },
      )
      await onSaved()
      useEditor.getState().say(t('props.cellsSaved', { n: ops.length, c: col }))
      setEditing(false)
      setTyped(new Map())
    } catch (err) {
      const e = errorOf(err)
      setError(t(`uploadErr.${e.code}`, { defaultValue: t('uploadErr.unknown', { code: e.code }) }))
    } finally {
      setBusy('no')
    }
  }

  return (
    <div className="col-data">
      {code === null ? (
        <button
          type="button"
          className="btn sm"
          disabled={busy !== 'no'}
          onClick={() => {
            setCode(col)
            setCodeBad(null)
          }}
        >
          {t('edit.rename')}
        </button>
      ) : (
        <form
          className="code-form"
          onSubmit={(e) => {
            e.preventDefault()
            void saveCode()
          }}
        >
          <input
            ref={codeInput}
            className={`input${codeBad ? ' bad' : ''}`}
            value={code}
            aria-label={t('edit.codePh')}
            placeholder={t('edit.codePh')}
            disabled={busy !== 'no'}
            onChange={(e) => {
              setCode(e.target.value)
              setCodeBad(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setCode(null)
            }}
          />
          <button type="submit" className="btn primary sm" disabled={busy !== 'no'}>
            {t('common.done')}
          </button>
          {codeBad && <div className="err-text small">{codeBad}</div>}
        </form>
      )}
      <div className="ind-stats">
        <span>
          n <b>{view.rows.length}</b>
        </span>
        {view.mean !== null && (
          <span>
            {t('props.mean')} <b>{fmt2(view.mean)}</b>
          </span>
        )}
        {view.min !== null && (
          <span>
            min <b>{view.min}</b>
          </span>
        )}
        {view.max !== null && (
          <span>
            max <b>{view.max}</b>
          </span>
        )}
      </div>
      <div className="row ind-mode">
        <span className={`badge${editing ? ' amber' : ''}`}>
          {editing ? `✎ ${t('props.modeEdit')}` : `👁 ${t('props.modeView')}`}
        </span>
        <span className="spacer" />
        <button
          type="button"
          className={`btn sm${editing ? ' primary' : ''}`}
          disabled={busy !== 'no'}
          onClick={() => {
            if (editing) void done()
            else setEditing(true)
          }}
        >
          {busy === 'waking'
            ? t('file.waking')
            : busy === 'saving'
              ? t('upload.saving')
              : editing
                ? t('common.done')
                : `✎ ${t('props.editData')}`}
        </button>
      </div>
      {editing && <p className="small muted">{t('props.editHint')}</p>}
      {error && <div className="err-text small">{error}</div>}
      <div className={`ind-data${editing ? ' editing' : ''}`}>
        <table className="data mini">
          <thead>
            <tr>
              <th>#</th>
              <th>{col}</th>
            </tr>
          </thead>
          <tbody>
            {view.rows.map((r, i) => {
              const text = typed.get(r.id)
              const changed = text !== undefined && !bad(text) && parseNumber(text) !== r.value
              const cls =
                changed || isEdited(view.edited, r.id, col)
                  ? 'edited'
                  : view.imputed.has(r.id)
                    ? 'imputed'
                    : ''
              return (
                <tr key={r.id}>
                  <td>{r.id}</td>
                  <td className={cls}>
                    {editing ? (
                      <input
                        className={`cell-in${text !== undefined && bad(text) ? ' bad' : ''}`}
                        inputMode="decimal"
                        data-r={i}
                        aria-label={`${col} ${r.id}`}
                        value={text ?? (r.value === null ? '' : String(r.value))}
                        onChange={(e) => {
                          const next = new Map(typed)
                          next.set(r.id, e.target.value)
                          setTyped(next)
                          if (bad(e.target.value)) useEditor.getState().say(t('props.numOnly'))
                        }}
                        onKeyDown={(e) => {
                          if (e.key !== 'Enter') return
                          e.preventDefault()
                          const box = e.currentTarget.closest('tbody')
                          const below = box?.querySelector<HTMLInputElement>(
                            `input[data-r="${String(i + 1)}"]`,
                          )
                          below?.focus()
                          below?.select()
                        }}
                      />
                    ) : (
                      (r.value ??
                      (view.imputed.has(r.id) && view.mean !== null ? fmt2(view.mean) : ''))
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="small muted ind-legend">
        <span className="sw imputed" />
        {t('props.legImp')} <span className="sw edited" />
        {t('props.legEd')}
      </div>
      {onOpenFull && (
        <button type="button" className="btn sm wide" onClick={onOpenFull}>
          {t('props.openFull')}
        </button>
      )}
    </div>
  )
}
