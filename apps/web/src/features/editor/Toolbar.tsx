// Editor toolbar (prototype M3): back to the data, undo/redo, the connect and moderator tools
// (one click = one link, double click = stays on until Esc), empty construct, higher-order
// construct, model check and Run.
import { useReactFlow } from '@xyflow/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RunDialog } from '../results/RunDialog'
import { dataStamp, isStale, lastRunOf } from '../results/result'
import { addConstruct, addHigherOrder, freeName, parseSel, validate, type Issue } from './actions'
import { ModelFileButtons, type OpenReport } from './ModelFile'
import type { EditorSource } from './source'
import { SAMPLE_ID } from './source'
import { useEditor, type Mode } from './store'

/** How long "the model is valid" stays on screen. */
const OK_MS = 2500

export function Toolbar({
  source,
  onIssues,
  name,
  onName,
  onOpened,
  onEditData,
}: {
  source: EditorSource
  onIssues: (issues: Issue[] | null) => void
  name: string
  onName: (name: string) => void
  onOpened: (name: string, report: OpenReport) => void
  /** Opens the data editor; absent for the sample data. */
  onEditData?: () => void
}) {
  const { t } = useTranslation()
  const canUndo = useEditor((s) => s.past.length > 0)
  const canRedo = useEditor((s) => s.future.length > 0)
  const mode = useEditor((s) => s.mode)
  const sticky = useEditor((s) => s.sticky)
  const { screenToFlowPosition } = useReactFlow()
  const [running, setRunning] = useState(false)
  const last = lastRunOf(source.key)
  const stale = last !== null && isStale(last, source.edits)

  const tool = (m: Exclude<Mode, null>) => ({
    className: `btn sm${mode === m ? ' primary' : ''}${mode === m && sticky ? ' sticky' : ''}`,
    title: t('editor.stickyTip'),
    'aria-pressed': mode === m,
    onClick: (e: React.MouseEvent) => {
      if (e.detail > 1) return
      const st = useEditor.getState()
      st.setMode(st.mode === m ? null : m)
    },
    onDoubleClick: () => {
      const st = useEditor.getState()
      st.setMode(m, true)
      st.say(t('toast.sticky'))
    },
  })

  const centre = () => {
    const box = document.querySelector('.pls-canvas')?.getBoundingClientRect()
    return box
      ? screenToFlowPosition({ x: box.left + box.width / 2, y: box.top + box.height / 3 })
      : { x: 0, y: 0 }
  }

  const addEmpty = () => {
    const st = useEditor.getState()
    let id = ''
    st.run((d) => {
      id = addConstruct(d, freeName(d, t('editor.newName')), centre(), [])
    })
    st.select([id])
    st.setRenaming(id)
  }

  const addHoc = () => {
    const st = useEditor.getState()
    const dims = st.sel.filter((s) => {
      const it = parseSel(s)
      return it.kind === 'construct'
    })
    if (dims.length < 2) {
      st.say(t('toast.hocNeed'))
      return
    }
    let id = ''
    st.run((d) => {
      id = addHigherOrder(d, freeName(d, t('editor.hocName')), dims)
    })
    st.select([id])
    st.say(t('toast.hocAdded'))
  }

  /** Checks the model; returns true when it can run. */
  const check = () => {
    const st = useEditor.getState()
    const v = validate(st.doc, source.columns)
    st.setBad(v.bad)
    onIssues(v.issues)
    if (!v.issues.length) {
      window.setTimeout(() => {
        onIssues(null)
      }, OK_MS)
    }
    return v.issues.length === 0
  }

  const back = source.key === SAMPLE_ID ? '#upload' : `#upload/${source.key}`
  return (
    <div className="toolbar">
      <a className="btn ghost sm" href={back}>
        {t('editor.data')}
      </a>
      <input
        className="model-name"
        value={name}
        placeholder={t('editor.modelName')}
        aria-label={t('editor.modelName')}
        title={source.label}
        onChange={(e) => {
          onName(e.target.value)
        }}
      />
      {onEditData && (
        <button type="button" className="btn sm" onClick={onEditData}>
          {t('editor.editData')}
        </button>
      )}
      <div className="sep" />
      <button
        type="button"
        className="btn icon ghost"
        title={t('editor.undo')}
        aria-label={t('editor.undo')}
        disabled={!canUndo}
        onClick={() => {
          useEditor.getState().undo()
        }}
      >
        ↶
      </button>
      <button
        type="button"
        className="btn icon ghost"
        title={t('editor.redo')}
        aria-label={t('editor.redo')}
        disabled={!canRedo}
        onClick={() => {
          useEditor.getState().redo()
        }}
      >
        ↷
      </button>
      <div className="sep" />
      <button type="button" {...tool('connect')}>
        {t('editor.connect')}
      </button>
      <button type="button" {...tool('moderate')}>
        {t('editor.moderate')}
      </button>
      <button type="button" className="btn sm" onClick={addEmpty}>
        {t('editor.empty')}
      </button>
      <button type="button" className="btn sm" onClick={addHoc}>
        {t('editor.hoc')}
      </button>
      <span className="spacer" />
      <ModelFileButtons source={source} name={name} onOpened={onOpened} />
      <button type="button" className="btn sm" onClick={check}>
        {t('editor.check')}
      </button>
      <button
        type="button"
        className="btn primary btn-run"
        onClick={() => {
          if (check()) setRunning(true)
        }}
      >
        {t(stale ? 'editor.rerun' : 'editor.run')}
      </button>
      {running && (
        <RunDialog
          doc={useEditor.getState().doc}
          dataKey={source.key}
          name={name}
          data={dataStamp(source.edits)}
          onClose={() => {
            setRunning(false)
          }}
        />
      )}
    </div>
  )
}
