// Canvas controls (2.6d, 2.11): « collapse, zoom out / level / zoom in, "Fit", widen canvas
// (icon; hides both side panels, again shows them), grid, the hand tool (also lit while the
// right button moves the view) and ? quick help. Panel toggles ‹ › sit at the top of each edge.
import { useReactFlow, useViewport } from '@xyflow/react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ExpandIcon, ShrinkIcon } from '../../shared/ui/icons'
import { useEditor } from './store'

const OPEN_KEY = 'plsweb.hud'
const HELP_KEYS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7'] as const
const SHORTCUTS = [
  ['Delete', 'k1'],
  ['Esc', 'k2'],
  ['Ctrl + Z', 'k3'],
  ['Ctrl + Shift + Z / Ctrl + Y', 'k4'],
  ['Ctrl / Shift + click', 'k5'],
] as const

function readOpen(): boolean {
  try {
    return localStorage.getItem(OPEN_KEY) !== '0'
  } catch {
    return true
  }
}

const FIT = { padding: 0.15, maxZoom: 1.6, duration: 250 }
const STEP = { duration: 150 }

export function Hud(props: { wide: boolean; onWide: () => void }) {
  const { t } = useTranslation()
  const { zoomIn, zoomOut, fitView } = useReactFlow()
  const { zoom } = useViewport()
  const hand = useEditor((s) => s.mode === 'hand')
  const panning = useEditor((s) => s.panning)
  const grid = useEditor((s) => s.grid)
  const [open, setOpen] = useState(readOpen)
  const [help, setHelp] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  // The help card closes on Esc or a click anywhere else.
  useEffect(() => {
    if (!help) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setHelp(false)
      }
    }
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setHelp(false)
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('pointerdown', onDown, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('pointerdown', onDown, true)
    }
  }, [help])

  const toggleOpen = () => {
    const next = !open
    setOpen(next)
    if (!next) setHelp(false)
    try {
      localStorage.setItem(OPEN_KEY, next ? '1' : '0')
    } catch {
      // Not kept after a reload.
    }
  }
  const collapse = (
    <button
      type="button"
      className="btn icon sm hud-fold"
      aria-expanded={open}
      aria-label={t(open ? 'editor.hudHide' : 'editor.hudShow')}
      title={t(open ? 'editor.hudHide' : 'editor.hudShow')}
      onClick={toggleOpen}
    >
      {open ? '«' : '»'}
    </button>
  )
  if (!open) return <div className="canvas-hud">{collapse}</div>

  return (
    <div className="canvas-hud" ref={box}>
      {collapse}
      <button
        type="button"
        className="btn icon sm"
        aria-label={t('editor.zoomOut')}
        title={t('editor.zoomOut')}
        onClick={() => void zoomOut(STEP)}
      >
        −
      </button>
      <span className="badge">{Math.round(zoom * 100)}%</span>
      <button
        type="button"
        className="btn icon sm"
        aria-label={t('editor.zoomIn')}
        title={t('editor.zoomIn')}
        onClick={() => void zoomIn(STEP)}
      >
        +
      </button>
      <button type="button" className="btn sm" onClick={() => void fitView(FIT)}>
        {t('editor.fit')}
      </button>
      <button
        type="button"
        className="btn icon sm"
        aria-label={t(props.wide ? 'editor.exitWide' : 'editor.wide')}
        title={t(props.wide ? 'editor.exitWide' : 'editor.wide')}
        onClick={props.onWide}
      >
        {props.wide ? <ShrinkIcon /> : <ExpandIcon />}
      </button>
      <button
        type="button"
        className={`btn sm${grid ? ' on' : ''}`}
        aria-pressed={grid}
        title={t('editor.gridTip')}
        onClick={() => {
          useEditor.getState().setGrid(!grid)
        }}
      >
        {t('editor.grid')}
      </button>
      <button
        type="button"
        className={`btn icon sm${hand || panning ? ' primary' : ''}`}
        aria-pressed={hand || panning}
        aria-label={t('editor.hand')}
        title={t('editor.hand')}
        onClick={() => {
          const st = useEditor.getState()
          st.setMode(hand ? null : 'hand')
        }}
      >
        ✋
      </button>
      <button
        type="button"
        className={`btn icon sm${help ? ' on' : ''}`}
        aria-expanded={help}
        aria-label={t('editor.help')}
        title={t('editor.help')}
        onClick={() => {
          setHelp(!help)
        }}
      >
        ?
      </button>
      {help && (
        <div className="hud-help" role="dialog" aria-label={t('editor.help')}>
          <h4>{t('editor.helpTitle')}</h4>
          <ul>
            {HELP_KEYS.map((k) => (
              <li key={k}>{t(`editor.help_${k}`)}</li>
            ))}
          </ul>
          <h4>{t('editor.keysTitle')}</h4>
          <dl>
            {SHORTCUTS.map(([keys, k]) => (
              <div key={k}>
                <dt>
                  <kbd>{keys}</kbd>
                </dt>
                <dd>{t(`editor.help_${k}`)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  )
}

export function PanelToggle(props: {
  side: 'left' | 'right'
  hidden: boolean
  onToggle: () => void
}) {
  const { t } = useTranslation()
  const { side, hidden } = props
  const label =
    side === 'left'
      ? t(hidden ? 'editor.showLeft' : 'editor.toggleLeft')
      : t(hidden ? 'editor.showRight' : 'editor.toggleRight')
  const arrow = (side === 'left') === hidden ? '›' : '‹'
  return (
    <button
      type="button"
      className={`panel-toggle ${side}`}
      title={label}
      aria-label={label}
      aria-expanded={!hidden}
      onClick={props.onToggle}
    >
      {arrow}
    </button>
  )
}
