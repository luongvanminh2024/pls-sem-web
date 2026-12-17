// ⤢ "Enlarge code" window (2.13): grows out of the button that opened it with an ease-out, shows
// the whole code in a large font, copy and (for .R files) download; Esc, ✕ or a click outside
// shrinks it back into the button. Used by every R code box (editor Code R tab, M4 R output,
// Export R code).
import { CheckIcon, CloseIcon, CopyIcon, DownloadIcon } from './icons'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'

const CLOSE_MS = 260
const GROW_DELAY_MS = 20
const COPIED_MS = 1500

interface Props {
  title: string
  text: string
  /** The coloured code. */
  children: ReactNode
  /** The button that opened the window; the window grows from and shrinks back into it. */
  from: HTMLElement | null
  onClose: () => void
}

export function CodeZoom({ title, text, children, from, onClose }: Props) {
  const { t } = useTranslation()
  const win = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const [phase, setPhase] = useState<'start' | 'open' | 'closing'>('start')
  const [copied, setCopied] = useState(false)
  const start = useRef('')

  // Start at the size and place of the button.
  useLayoutEffect(() => {
    const w = win.current?.getBoundingClientRect()
    const r = from?.getBoundingClientRect()
    if (w && r && w.width && win.current) {
      start.current = `translate(${String(r.left - w.left)}px, ${String(r.top - w.top)}px) scale(${String(Math.max(0.05, r.width / w.width))}, ${String(Math.max(0.05, r.height / w.height))})`
      win.current.style.transformOrigin = 'top left'
      win.current.style.transform = start.current
    }
    // Paint the start, then grow (a timer, not animation frames: those stop in hidden tabs).
    win.current?.getBoundingClientRect()
    const id = window.setTimeout(() => {
      if (win.current) win.current.style.transform = ''
      setPhase('open')
      closeBtn.current?.focus()
    }, GROW_DELAY_MS)
    return () => {
      window.clearTimeout(id)
    }
  }, [from])

  const close = () => {
    if (phase === 'closing') return
    setPhase('closing')
    if (win.current && start.current) win.current.style.transform = start.current
    window.setTimeout(() => {
      onClose()
      from?.focus()
    }, CLOSE_MS)
  }
  const closeRef = useRef(close)
  useEffect(() => {
    closeRef.current = close
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      closeRef.current()
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
    }
  }, [])

  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
    const a = document.createElement('a')
    a.href = url
    a.download = title
    a.click()
    URL.revokeObjectURL(url)
  }

  return createPortal(
    <div
      className={`czoom${phase === 'open' ? ' open' : ''}${phase === 'closing' ? ' closing' : ''}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div ref={win} className="czoom-win" role="dialog" aria-modal="true" aria-label={title}>
        <div className="czoom-head">
          <span className="czoom-title">{title}</span>
          <span className="spacer" />
          {title.endsWith('.R') && (
            <button
              type="button"
              className="icon-btn dark"
              title={t('rcode.dl')}
              aria-label={t('rcode.dl')}
              onClick={download}
            >
              <DownloadIcon />
            </button>
          )}
          <button
            type="button"
            className="icon-btn dark"
            title={t('common.copy')}
            aria-label={t('common.copy')}
            onClick={() => {
              void navigator.clipboard.writeText(text).then(() => {
                setCopied(true)
                window.setTimeout(() => {
                  setCopied(false)
                }, COPIED_MS)
              })
            }}
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
          </button>
          <button
            ref={closeBtn}
            type="button"
            className="icon-btn dark"
            title={t('code.shrink')}
            aria-label={t('code.shrink')}
            onClick={close}
          >
            <CloseIcon />
          </button>
        </div>
        <pre className="czoom-pre">{children}</pre>
      </div>
    </div>,
    document.body,
  )
}
