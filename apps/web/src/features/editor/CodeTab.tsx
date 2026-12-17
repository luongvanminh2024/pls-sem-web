// "Code R" tab of the editor's right panel (2.6c): seminr code for the model, coloured like
// RStudio, rebuilt on every change; download, refresh and copy buttons.
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CodeZoom } from '../../shared/ui/CodeZoom'
import { CheckIcon, CopyIcon, DownloadIcon, ExpandIcon, RefreshIcon } from '../../shared/ui/icons'
import { dataLine, highlightR, rCode, type Token } from './rcode'
import type { EditorSource } from './source'
import { SAMPLE_ID } from './source'
import { useEditor } from './store'

const COPIED_MS = 1500

/** Time now; `rebuild` only ties the call to a new code or a refresh. */
const clock = (rebuild: number) =>
  rebuild >= 0 ? new Date().toLocaleTimeString('en-GB', { hour12: false }) : ''

export function CodeTab({ source }: { source: EditorSource }) {
  const { t } = useTranslation()
  const doc = useEditor((s) => s.doc)
  const [flash, setFlash] = useState(0)
  const [copied, setCopied] = useState(false)
  // The ⤢ button that opened the zoom window, or null when it is closed.
  const [zoomFrom, setZoomFrom] = useState<HTMLElement | null>(null)
  const read = dataLine(source.key === SAMPLE_ID, source.label)
  const code = useMemo(() => rCode(doc, read, t), [doc, read, t])
  // The time of the last rebuild (a new code or the refresh button).
  const stamp = useMemo(() => clock(code.length + flash), [code, flash])
  const tokens = useMemo(() => highlightR(code), [code])

  const download = () => {
    const url = URL.createObjectURL(new Blob([code], { type: 'text/plain' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${t('code.fileBase')}.R`
    a.click()
    URL.revokeObjectURL(url)
    useEditor.getState().say(t('toast.downloaded'))
  }
  const copy = () => {
    void navigator.clipboard.writeText(code).then(() => {
      setCopied(true)
      window.setTimeout(() => {
        setCopied(false)
      }, COPIED_MS)
    })
  }

  return (
    <div className="code-tab">
      <div className="row code-head">
        <span className="small muted">{t('code.updated', { d: stamp })}</span>
        <span className="spacer" />
        <button
          type="button"
          className="icon-btn"
          title={t('rcode.dl')}
          aria-label={t('rcode.dl')}
          onClick={download}
        >
          <DownloadIcon />
        </button>
        <button
          type="button"
          className="icon-btn"
          title={t('code.enlarge')}
          aria-label={t('code.enlarge')}
          onClick={(e) => {
            setZoomFrom(e.currentTarget)
          }}
        >
          <ExpandIcon />
        </button>
        <button
          type="button"
          className="icon-btn"
          title={t('code.refresh')}
          aria-label={t('code.refresh')}
          onClick={() => {
            setFlash((n) => n + 1)
            useEditor.getState().say(t('toast.codeRefreshed'))
          }}
        >
          <RefreshIcon />
        </button>
        <button
          type="button"
          className="icon-btn"
          title={t('code.copy')}
          aria-label={t('code.copy')}
          onClick={copy}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </button>
      </div>
      <p className="small muted">{t('code.hint')}</p>
      <pre key={flash} className={`code-pane${flash ? ' flash' : ''}`}>
        <Coloured tokens={tokens} />
      </pre>
      {zoomFrom && (
        <CodeZoom
          title={`${t('code.fileBase')}.R`}
          text={code}
          from={zoomFrom}
          onClose={() => {
            setZoomFrom(null)
          }}
        >
          <Coloured tokens={tokens} />
        </CodeZoom>
      )}
    </div>
  )
}

function Coloured({ tokens }: { tokens: Token[] }) {
  return tokens.map((tok, i) =>
    tok.cls ? (
      <span key={i} className={tok.cls}>
        {tok.text}
      </span>
    ) : (
      tok.text
    ),
  )
}
