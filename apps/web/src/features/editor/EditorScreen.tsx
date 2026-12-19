// M3 "Draw the model" (docs/plan.md D2): toolbar, column list on the left, canvas in the middle,
// properties on the right. Opened as #editor/<upload id> or #editor/mobi for the sample.
import { ReactFlowProvider } from '@xyflow/react'
import '@xyflow/react/dist/base.css'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { saveEdits } from '../../shared/api/uploads'
import { isStale, lastRunOf, type SavedRun } from '../results/result'
import { DataEditor } from '../upload/DataEditor'
import { errorOf, shownEdits, whileWaking } from '../upload/useUpload'
import { deleteSelection, renameColumns, type Issue } from './actions'
import { renamedBetween } from './file'
import { Canvas } from './Canvas'
import { CodeTab } from './CodeTab'
import { Hud, PanelToggle } from './Hud'
import './editor.css'
import { IndicatorList } from './IndicatorList'
import { emptyDoc } from './model'
import { PropsPanel } from './PropsPanel'
import { OpenNote, type OpenReport } from './ModelFile'
import { loadSource, readDraft, readName, writeDraft, writeName, type EditorSource } from './source'
import { useEditor } from './store'
import { Toolbar } from './Toolbar'

type Loading =
  { phase: 'loading' } | { phase: 'error'; code: string } | { phase: 'ready'; source: EditorSource }

const DRAFT_DELAY_MS = 400

export function EditorScreen({ dataKey }: { dataKey: string }) {
  const { t } = useTranslation()
  const [state, setState] = useState<Loading>({ phase: 'loading' })

  useEffect(() => {
    let alive = true
    loadSource(dataKey, t('editor.sampleLabel'))
      .then((source) => {
        if (!alive) return
        useEditor.getState().load(readDraft(dataKey) ?? emptyDoc())
        setState({ phase: 'ready', source })
      })
      .catch((err: unknown) => {
        if (alive) setState({ phase: 'error', code: errorOf(err).code })
      })
    return () => {
      alive = false
    }
  }, [dataKey, t])

  // Save the drawing in the browser shortly after each change.
  useEffect(() => {
    if (state.phase !== 'ready') return
    let timer = 0
    const unsub = useEditor.subscribe((s, prev) => {
      if (s.doc === prev.doc) return
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        writeDraft(dataKey, s.doc)
      }, DRAFT_DELAY_MS)
    })
    return () => {
      window.clearTimeout(timer)
      writeDraft(dataKey, useEditor.getState().doc)
      unsub()
    }
  }, [state.phase, dataKey])

  if (state.phase === 'loading') {
    return <main className="container muted">{t('editor.loading')}</main>
  }
  if (state.phase === 'error') {
    return (
      <main className="container stack">
        <div className="alert err">
          <span className="ico">⛔</span>
          <div>
            {t(`uploadErr.${state.code}`, {
              defaultValue: t('uploadErr.unknown', { code: state.code }),
            })}
          </div>
        </div>
        <a className="btn" href="#upload">
          {t('editor.data')}
        </a>
      </main>
    )
  }
  const reload = async () => {
    const source = await loadSource(dataKey, t('editor.sampleLabel'))
    setState({ phase: 'ready', source })
  }
  return (
    <ReactFlowProvider>
      <Editor source={state.source} reload={reload} />
    </ReactFlowProvider>
  )
}

const NARROW = '(max-width: 1024px)'
const narrowScreen = () => window.matchMedia(NARROW).matches

function Editor({ source, reload }: { source: EditorSource; reload: () => Promise<void> }) {
  const { t } = useTranslation()
  const [name, setName] = useState(() => readName(source.key))
  const [opened, setOpened] = useState<OpenReport | null>(null)
  const [dataOpen, setDataOpen] = useState(false)
  const [tab, setTab] = useState<'props' | 'code'>('props')
  // On tablets and phones the side panels are drawers, closed at first.
  const [hideLeft, setHideLeft] = useState(narrowScreen)
  const [hideRight, setHideRight] = useState(narrowScreen)
  const wide = hideLeft && hideRight
  const ready = source.ready
  const shownNotice = useEditor((s) => s.notice?.text)
  const mode = useEditor((s) => s.mode)
  const pending = useEditor((s) => s.pending)
  const sticky = useEditor((s) => s.sticky)
  const [issues, setIssues] = useState<Issue[] | null>(null)
  // Step 1.8: the last run used data that has been edited since.
  const last = lastRunOf(source.key)
  const stale = last !== null && isStale(last, source.edits)
  const firstEdits = useRef(true)
  useEffect(() => {
    if (firstEdits.current) {
      firstEdits.current = false
      return
    }
    if (stale) useEditor.getState().say(t('props.rerun'))
    // Only when the saved edits change (after a save in the data editor or the column panel).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source.edits])

  // Keyboard: Delete removes the selection, Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y undo and redo,
  // Esc turns a tool off and clears the selection. Ignored while typing in a box or in a dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement
      if (el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return
      // A dialog (the data editor) is open: its keys are its own.
      if (document.querySelector('[role="dialog"]')) return
      const st = useEditor.getState()
      const mod = e.ctrlKey || e.metaKey
      if ((e.key === 'Delete' || e.key === 'Backspace') && st.sel.length) {
        e.preventDefault()
        st.run((d) => {
          deleteSelection(d, st.sel)
        })
        st.select([])
        st.say(t('toast.deleted'))
      } else if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) st.redo()
        else st.undo()
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        st.redo()
      } else if (e.key === 'Escape') {
        st.setMode(null)
        st.select([])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [t])

  // The issue list goes away as soon as the model changes; the red marks too.
  useEffect(
    () =>
      useEditor.subscribe((s, prev) => {
        if (s.doc === prev.doc) return
        if (s.bad.length) s.setBad([])
        setIssues(null)
      }),
    [],
  )

  const handHint = mode === 'hand' ? t('hint.hand') : null
  const step = mode === 'connect' ? (pending ? 'hint.connect2' : 'hint.connect1') : null
  const modStep = mode === 'moderate' ? (pending ? 'hint.moderate2' : 'hint.moderate1') : null
  const hintKey = step ?? modStep
  const hint = hintKey ? t(hintKey) + (sticky ? ` · ${t('hint.sticky')}` : '') : handHint

  return (
    <section className="editor-screen">
      <Toolbar
        source={source}
        onIssues={setIssues}
        name={name}
        onName={(n) => {
          setName(n)
          writeName(source.key, n)
        }}
        onOpened={(n, report) => {
          if (n) {
            setName(n)
            writeName(source.key, n)
          }
          setIssues(null)
          setOpened(report)
        }}
        onEditData={
          ready
            ? () => {
                setDataOpen(true)
              }
            : undefined
        }
      />
      {ready && dataOpen && (
        <DataEditor
          ready={ready}
          initial={shownEdits(ready.upload, ready.official)}
          onClose={() => {
            setDataOpen(false)
          }}
          onSave={async (next, onWaking) => {
            await whileWaking(() => saveEdits(source.key, next), onWaking)
            // Columns renamed in the data are renamed in the drawing too.
            const renames = renamedBetween(source.headers, source.edits.ops, next.ops)
            if (renames.size) {
              useEditor.getState().run((d) => {
                renameColumns(d, renames)
              })
            }
            await reload()
            setDataOpen(false)
          }}
        />
      )}
      <div
        className={[
          'editor',
          tab === 'code' ? 'code-open' : '',
          hideLeft ? 'hide-left' : '',
          hideRight ? 'hide-right' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <aside className="panel">
          <IndicatorList columns={source.columns} />
        </aside>
        <div className="canvas-wrap">
          <Canvas />
          <PanelToggle
            side="left"
            hidden={hideLeft}
            onToggle={() => {
              setHideLeft(!hideLeft)
            }}
          />
          <PanelToggle
            side="right"
            hidden={hideRight}
            onToggle={() => {
              setHideRight(!hideRight)
            }}
          />
          <Hud
            wide={wide}
            onWide={() => {
              setHideLeft(!wide)
              setHideRight(!wide)
            }}
          />
          {(shownNotice ?? hint) && <div className="canvas-hint">{shownNotice ?? hint}</div>}
          {issues && <Issues issues={issues} />}
          {!issues && !opened && stale && <StaleNote run={last} />}
          {!issues && opened && (
            <OpenNote
              report={opened}
              source={source}
              onApplied={reload}
              onClose={() => {
                setOpened(null)
              }}
            />
          )}
        </div>
        <aside className="panel right">
          <div className="tabs" role="tablist">
            {(['props', 'code'] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                className={`tab${tab === k ? ' on' : ''}`}
                onClick={() => {
                  setTab(k)
                }}
              >
                {t(k === 'props' ? 'editor.props' : 'editor.code')}
              </button>
            ))}
          </div>
          <div className="panel-body">
            {tab === 'props' ? (
              <PropsPanel
                source={source}
                reload={reload}
                onEditData={
                  ready
                    ? () => {
                        setDataOpen(true)
                      }
                    : undefined
                }
              />
            ) : (
              <CodeTab source={source} />
            )}
          </div>
        </aside>
      </div>
    </section>
  )
}

/** "The data changed after the last run": the old results need a re-run (step 1.8). */
function StaleNote({ run }: { run: SavedRun }) {
  const { t } = useTranslation()
  return (
    <div className="issues">
      <div className="alert warn" role="status">
        <span className="ico">⚠</span>
        <div className="stack-tight">
          <b>{t('stale.title')}</b>
          <div className="small">{t('stale.editor')}</div>
          <a className="small" href={`#results/${run.jobId}`}>
            {t('stale.old')}
          </a>
        </div>
      </div>
    </div>
  )
}

/** Result of the model check; clicking a line selects the construct it is about. */
function Issues({ issues }: { issues: Issue[] }) {
  const { t } = useTranslation()
  if (!issues.length) {
    return (
      <div className="issues">
        <div className="alert ok">
          <span className="ico">✓</span>
          <div>{t('val.ok')}</div>
        </div>
      </div>
    )
  }
  return (
    <div className="issues">
      <div className="alert err" role="alert">
        <span className="ico">⛔</span>
        <div>
          <b>{t('val.title', { n: issues.length })}</b>
          <ul className="imputed-list">
            {issues.map((it, i) => (
              <li key={`${it.key}-${String(i)}`}>
                {it.id ? (
                  <button
                    type="button"
                    className="linklike"
                    onClick={() => {
                      useEditor.getState().select([it.id])
                    }}
                  >
                    {t(it.key, it.params)}
                  </button>
                ) : (
                  t(it.key, it.params)
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
