// M4 results screen (prototype #results): back to the editor, the model with R's numbers on it,
// then the result tabs. Step 3.1 fills tab 1 (basic PLS): Excel-style tables, each with a copy
// button whose text pastes cell by cell into Excel, and the raw R output.
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckIcon, CopyIcon, ExpandIcon } from '../../shared/ui/icons'
import { CodeZoom } from '../../shared/ui/CodeZoom'
import { getUpload, type Edits } from '../../shared/api/uploads'
import { SAMPLE_ID } from '../editor/source'
import { editsOf } from '../upload/useUpload'
import { ResultDiagram } from './ResultDiagram'
import { RunDialog } from './RunDialog'
import {
  TABS,
  dataStamp,
  fmt,
  isStale,
  loadRun,
  overlayOf,
  type Block,
  type ROutputBlock,
  type TableBlock,
} from './result'
import '../editor/editor.css'
import './results.css'

const COPIED_MS = 1500

/** Copy text, and show a tick on the button for a moment. */
function useCopy(): [boolean, (text: string) => void] {
  const [copied, setCopied] = useState(false)
  const copy = (text: string) => {
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      window.setTimeout(() => {
        setCopied(false)
      }, COPIED_MS)
    })
  }
  return [copied, copy]
}

export function ResultsScreen({ jobId }: { jobId: string }) {
  const { t } = useTranslation()
  const run = loadRun(jobId)
  const [tab, setTab] = useState('basic')
  const [rerun, setRerun] = useState(false)
  const current = useCurrentEdits(run?.key)

  if (!run) {
    return (
      <main className="results-screen">
        <div className="card card-pad stack">
          <p>{t('results.gone')}</p>
          <p>
            <a className="btn" href="#home">
              {t('results.home')}
            </a>
          </p>
        </div>
      </main>
    )
  }

  const blocks = run.result.blocks
  const shown = blocks.filter((b) => b.tab === tab)
  const has = new Set(blocks.map((b) => b.tab))
  return (
    <main className="results-screen">
      <div className="results-bar row wrap">
        <a className="btn sm" href={`#editor/${run.key}`}>
          {t('results.edit')}
        </a>
        <span className="badge green">{t('results.done')}</span>
        <b className="results-name">{run.name}</b>
        <span className="spacer" />
        <span className="small muted">
          {t('results.engine', {
            v: run.result.engine.version,
            d: new Date(run.at).toLocaleString(),
          })}
        </span>
      </div>

      {current && isStale(run, current) && (
        <div className="alert warn results-stale" role="status">
          <span className="ico">⚠</span>
          <div className="stack-tight">
            <b>{t('stale.title')}</b>
            <div className="small">{t('stale.results')}</div>
          </div>
          <span className="spacer" />
          <button
            type="button"
            className="btn sm primary"
            onClick={() => {
              setRerun(true)
            }}
          >
            {t('editor.rerun')}
          </button>
        </div>
      )}
      {rerun && current && (
        <RunDialog
          doc={run.doc}
          dataKey={run.key}
          name={run.name}
          data={dataStamp(current)}
          onClose={() => {
            setRerun(false)
          }}
        />
      )}

      <div className="card diagram-card">
        <div className="pls-canvas results-diagram">
          <ResultDiagram doc={run.doc} overlay={overlayOf(run.result)} />
        </div>
      </div>
      <div className="legend">
        <span>
          <span className="sw sw-blue" />
          {t('legend.r2')}
        </span>
        <span>
          <b>0.506</b> {t('legend.coef')}
        </span>
        <span>
          <span className="sw sw-red" />
          {t('legend.red')}
        </span>
        <span>
          <span className="sw sw-amber" />
          {t('legend.amber')}
        </span>
      </div>

      <div className="card results-tabs-card">
        <div className="tabs" role="tablist">
          {TABS.map((k, i) => (
            <button
              key={k}
              type="button"
              role="tab"
              className={`tab${tab === k ? ' on' : ''}`}
              aria-selected={tab === k}
              disabled={!has.has(k)}
              title={has.has(k) ? undefined : t('results.tabLater')}
              onClick={() => {
                setTab(k)
              }}
            >
              <span className="n">{i + 1}</span>
              {t(`tab.${k}`)}
            </button>
          ))}
        </div>
        <div className="card-pad results-body" role="tabpanel">
          {tab === 'basic' ? <BasicTab blocks={shown} /> : <Blocks blocks={shown} />}
        </div>
      </div>
    </main>
  )
}

/** The upload's saved edits now (null for the sample, or until loaded), to spot a stale run. */
function useCurrentEdits(key: string | undefined): Edits | null {
  const [edits, setEdits] = useState<Edits | null>(null)
  useEffect(() => {
    if (!key || key === SAMPLE_ID) return
    let live = true
    getUpload(key)
      .then((u) => {
        if (live) setEdits(editsOf(u))
      })
      .catch(() => undefined) // no notice when the upload cannot be read; the numbers still show
    return () => {
      live = false
    }
  }, [key])
  return edits
}

/** Tab 1 in the prototype's layout: paths on top, then loadings beside R². */
function BasicTab({ blocks }: { blocks: Block[] }) {
  const byId = (id: string) => blocks.find((b) => b.id === id)
  const paths = byId('path_coefficients')
  const loadings = byId('loadings')
  const r2 = byId('r_squared')
  const placed = new Set(['path_coefficients', 'loadings', 'r_squared', 'overlay'])
  return (
    <>
      {paths && <BlockView block={paths} />}
      <div className="results-grid">
        <div>{loadings && <BlockView block={loadings} />}</div>
        <div>{r2 && <BlockView block={r2} />}</div>
      </div>
      <Blocks blocks={blocks.filter((b) => !placed.has(b.id))} />
    </>
  )
}

function Blocks({ blocks }: { blocks: Block[] }) {
  return blocks.map((b) => <BlockView key={b.id} block={b} />)
}

function BlockView({ block }: { block: Block }) {
  if (block.kind === 'table') return <XlTable block={block as TableBlock} />
  if (block.kind === 'r_output') return <ROutput block={block as ROutputBlock} />
  return null
}

/** Decimal mark of the browser's language: "," for vi-VN, "." for en-US. */
function decimalMark(): string {
  const part = new Intl.NumberFormat(navigator.language)
    .formatToParts(1.5)
    .find((p) => p.type === 'decimal')
  return part?.value ?? '.'
}

const FLAG = { ok: 'flag-green', warn: 'flag-amber', bad: 'flag-red' } as const

/** Excel-style table with a copy button (tab-separated: one value per Excel cell). */
function XlTable({ block }: { block: TableBlock }) {
  const { t } = useTranslation()
  const [copied, copy] = useCopy()
  const flags = new Map(
    (block.highlights ?? []).map((h) => [`${String(h.row)}:${String(h.col)}`, FLAG[h.level]]),
  )
  const head = block.columns.map((c) => t(c.label_key))
  const body = block.rows.map((row) =>
    row.map((v, j) => {
      const col = block.columns[j]
      return col && col.type !== 'text' ? fmt(v, col.decimals ?? 3) : fmt(v)
    }),
  )
  // Excel reads a number with the computer's own decimal mark (a comma on Vietnamese Windows),
  // so the copied numbers use the browser's mark; the screen keeps R's dot.
  const mark = decimalMark()
  const cells = body.map((row) =>
    row.map((v, j) => (block.columns[j]?.type === 'text' ? v : v.replace('.', mark))),
  )
  const tsv = [head, ...cells].map((r) => r.join('\t')).join('\n')
  return (
    <section className="xl-block">
      <div className="xl-head row">
        <h3>{t(block.title_key)}</h3>
        <span className="spacer" />
        <button
          type="button"
          className="icon-btn tcopy"
          title={t('table.copy')}
          aria-label={t('table.copy')}
          onClick={() => {
            copy(tsv)
          }}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </button>
      </div>
      <div className="xl-wrap">
        <table className="data xl">
          <thead>
            <tr>
              {head.map((h, j) => (
                <th
                  key={j}
                  scope="col"
                  className={block.columns[j]?.type === 'text' ? 'txt' : 'num'}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.map((row, i) => (
              <tr key={i}>
                {row.map((v, j) => {
                  const text = block.columns[j]?.type === 'text'
                  const flag = flags.get(`${String(i)}:${String(j)}`) ?? ''
                  return (
                    <td key={j} className={`${text ? 'txt' : 'num'} ${flag}`.trim()}>
                      {v}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(block.notes ?? []).map((n) => (
        <div key={n.code} className="note">
          {t(n.key)}
        </div>
      ))}
    </section>
  )
}

/** Raw R output (prototype .rout): collapse, enlarge and copy. */
function ROutput({ block }: { block: ROutputBlock }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(true)
  const [zoomFrom, setZoomFrom] = useState<HTMLElement | null>(null)
  const [copied, copy] = useCopy()
  const text = block.text.replace(/^\n+/, '')
  return (
    <div className={`rout${open ? '' : ' collapsed'}`}>
      <div className="rout-head">
        <b>{t(block.title_key)}</b>
        {block.command && <code>&gt; {block.command}</code>}
        <span className="spacer" />
        <button
          type="button"
          onClick={() => {
            setOpen((o) => !o)
          }}
        >
          {open ? t('rout.collapse') : t('rout.expand')}
        </button>
        <button
          type="button"
          className="icon-btn dark"
          title={t('rout.enlarge')}
          aria-label={t('rout.enlarge')}
          onClick={(e) => {
            setZoomFrom(e.currentTarget)
          }}
        >
          <ExpandIcon />
        </button>
        <button
          type="button"
          className="icon-btn dark"
          title={t('rout.copy')}
          aria-label={t('rout.copy')}
          onClick={() => {
            copy(text)
          }}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </button>
      </div>
      <pre>{text}</pre>
      {zoomFrom && (
        <CodeZoom
          title={t(block.title_key)}
          text={text}
          from={zoomFrom}
          onClose={() => {
            setZoomFrom(null)
          }}
        >
          {text}
        </CodeZoom>
      )}
    </div>
  )
}
