// Toolbar buttons "Download" / "Open file" for .plsweb (2.7), and the note shown after opening:
// columns the model needs that this data lacks, and column codes from the model that can be
// applied to this data (renames saved through R like the data editor's).
import { useReactFlow } from '@xyflow/react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { saveEdits } from '../../shared/api/uploads'
import { errorOf, whileWaking } from '../upload/useUpload'
import {
  applicableCodes,
  missingColumns,
  parsePlsweb,
  plswebName,
  toPlsweb,
  type ColumnCode,
} from './file'
import type { EditorSource } from './source'
import { SAMPLE_ID } from './source'
import { useEditor } from './store'

export interface OpenReport {
  file: string
  missing: string[]
  codes: ColumnCode[]
}

export function ModelFileButtons(props: {
  source: EditorSource
  name: string
  onOpened: (name: string, report: OpenReport) => void
}) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const { fitView } = useReactFlow()
  const { source, name, onOpened } = props

  const download = () => {
    const st = useEditor.getState()
    if (!st.doc.model.constructs.length) {
      st.say(t('val.empty'))
      return
    }
    const text = toPlsweb(st.doc, source, name || source.label)
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = plswebName(name || source.label.replace(/\.[^.]+$/, ''))
    a.click()
    URL.revokeObjectURL(url)
    st.say(t('toast.downloaded'))
  }

  const open = async (file: File) => {
    const st = useEditor.getState()
    const opened = parsePlsweb(await file.text())
    if (!opened.ok) {
      st.say(t(`file.${opened.error}`))
      return
    }
    st.run((d) => {
      d.model = opened.doc.model
      d.layout = opened.doc.layout
    })
    st.select([])
    st.say(t('toast.opened', { name: file.name }))
    window.setTimeout(() => {
      void fitView({ padding: 0.15, maxZoom: 1 })
    }, 50)
    onOpened(opened.name, {
      file: file.name,
      missing: missingColumns(opened.doc, source),
      codes: applicableCodes(opened.codes, source),
    })
  }

  return (
    <>
      <button type="button" className="btn sm" onClick={download}>
        {t('editor.download')}
      </button>
      <button
        type="button"
        className="btn sm"
        onClick={() => {
          input.current?.click()
        }}
      >
        {t('editor.open')}
      </button>
      <input
        ref={input}
        type="file"
        accept=".plsweb,application/json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void open(f)
        }}
      />
    </>
  )
}

/** Note after opening a file; "Apply codes" renames this data's columns like the model's. */
export function OpenNote(props: {
  report: OpenReport
  source: EditorSource
  onApplied: () => Promise<void>
  onClose: () => void
}) {
  const { t } = useTranslation()
  const { report, source, onApplied, onClose } = props
  const [busy, setBusy] = useState<'idle' | 'saving' | 'waking'>('idle')
  const [error, setError] = useState<string | null>(null)
  const canApply = report.codes.length > 0 && source.key !== SAMPLE_ID

  const apply = async () => {
    setBusy('saving')
    setError(null)
    try {
      const ops = [...source.edits.ops, { op: 'rename' as const, renames: report.codes }]
      await whileWaking(
        () => saveEdits(source.key, { ops, hidden: source.edits.hidden }),
        () => {
          setBusy('waking')
        },
      )
      await onApplied()
      useEditor.getState().say(t('file.codesApplied', { n: report.codes.length }))
      onClose()
    } catch (err) {
      const e = errorOf(err)
      setError(t(`uploadErr.${e.code}`, { defaultValue: t('uploadErr.unknown', { code: e.code }) }))
      setBusy('idle')
    }
  }

  if (!report.missing.length && !canApply) return null
  return (
    <div className="issues">
      <div className={`alert ${report.missing.length ? 'warn' : 'info'}`} role="status">
        <span className="ico">{report.missing.length ? '⚠' : 'ℹ'}</span>
        <div className="stack-tight">
          {canApply && (
            <div>
              <b>{t('file.codesTitle', { n: report.codes.length })}</b>
              <div className="small">
                {report.codes.map((c) => `${c.from} → ${c.to}`).join('; ')}
              </div>
              <button
                type="button"
                className="btn primary sm"
                disabled={busy !== 'idle'}
                onClick={() => void apply()}
              >
                {busy === 'waking'
                  ? t('file.waking')
                  : busy === 'saving'
                    ? t('file.applying')
                    : t('file.applyCodes')}
              </button>
            </div>
          )}
          {report.missing.length > 0 && (
            <div>
              <b>{t('file.missingTitle', { n: report.missing.length })}</b>
              <div className="small">{report.missing.join(', ')}</div>
            </div>
          )}
          {error && <div className="err-text">{error}</div>}
          <button type="button" className="linklike" onClick={onClose}>
            {t('file.dismiss')}
          </button>
        </div>
      </div>
    </div>
  )
}
