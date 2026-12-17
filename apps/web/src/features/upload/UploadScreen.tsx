// M2 "Upload data" (docs/plan.md D1): choose or drop a .xlsx/.csv/.sav file, R reads it, and a
// preview shows the file name, row and column counts and the first rows. .csv/.xlsx also get an
// instant browser preview, clearly labelled, until R's official reading replaces it (1.1).
// The result panel (ResultPanel) shows empty cells, text columns, editing and downloads.
import { useRef, useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Preview } from './Preview'
import { ResultPanel } from './ResultPanel'
import { useUpload } from './useUpload'

const ACCEPT = '.xlsx,.csv,.sav'

/** Upload screen with the drop zone and the preview table. */
export function UploadScreen({ openId }: { openId?: string }) {
  const { t } = useTranslation()
  const { state, send, fromLink, refresh, save, download } = useUpload(openId)
  const [link, setLink] = useState('')
  const [linkEmpty, setLinkEmpty] = useState(false)
  const [lastLink, setLastLink] = useState(false)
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
    if (file && !busy) {
      setLastLink(false)
      void send(file)
    }
  }
  const getLink = () => {
    if (busy) return
    if (!link.trim()) {
      setLinkEmpty(true)
      return
    }
    setLinkEmpty(false)
    setLastLink(true)
    void fromLink(link.trim())
  }

  return (
    <main className="container stack">
      <div className="row wrap">
        <a className="btn ghost" href="#home">
          {t('common.back')}
        </a>
        <h2>{t('upload.title')}</h2>
        <span className="spacer" />
        <a className="btn" href="#editor/mobi">
          {t('upload.sample')}
        </a>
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
            if (file) {
              setLastLink(false)
              void send(file)
            }
          }}
        />
      </div>
      <section className="card card-pad link-import" aria-labelledby="link-title">
        <div className="row wrap">
          <span aria-hidden="true">🔗</span>
          <h3 id="link-title">{t('upload.linkTitle')}</h3>
          <span className="badge">{t('upload.linkBadge')}</span>
        </div>
        <p className="muted small">{t('upload.linkSub')}</p>
        <form
          className="row link-row"
          onSubmit={(e) => {
            e.preventDefault()
            getLink()
          }}
        >
          <input
            className="input"
            type="url"
            inputMode="url"
            value={link}
            placeholder={t('upload.linkPh')}
            aria-label={t('upload.linkTitle')}
            onChange={(e) => {
              setLink(e.target.value)
            }}
          />
          <button type="submit" className="btn primary" disabled={busy}>
            {t('upload.linkGo')}
          </button>
        </form>
        {linkEmpty && <p className="small err-text">{t('upload.linkEmpty')}</p>}
        <details className="small muted">
          <summary>{t('upload.linkHowT')}</summary>
          <ol className="link-how">
            <li>{t('upload.linkHow1')}</li>
            <li>{t('upload.linkHow2')}</li>
            <li>{t('upload.linkHow3')}</li>
          </ol>
        </details>
      </section>
      {state.phase === 'working' && (
        <div className="alert info" role="status">
          <span className="ico">⏳</span>
          <div>
            {state.waking
              ? t('run.waking')
              : state.step === 'sending'
                ? t('upload.sending', { name: state.filename })
                : state.step === 'opening'
                  ? t('upload.opening')
                  : state.step === 'fetching'
                    ? t('upload.fetching')
                    : t('upload.reading', { name: state.filename || t('upload.linkData') })}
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
            <b>{lastLink ? t('upload.linkErrT') : t('upload.errTitle')}</b>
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
      {state.phase === 'ready' && (
        <ResultPanel ready={state} save={save} download={download} refresh={refresh} />
      )}
    </main>
  )
}
