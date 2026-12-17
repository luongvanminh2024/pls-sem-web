// Canvas controls (2.6d, 2.11): zoom out / level / zoom in, "Fit", "Widen canvas" (hides both side
// panels; again shows them), and the hand tool. Panel toggles ‹ › sit at the top of each edge.
import { useReactFlow, useViewport } from '@xyflow/react'
import { useTranslation } from 'react-i18next'
import { useEditor } from './store'

const FIT = { padding: 0.15, maxZoom: 1.6, duration: 250 }
const STEP = { duration: 150 }

export function Hud(props: { wide: boolean; onWide: () => void }) {
  const { t } = useTranslation()
  const { zoomIn, zoomOut, fitView } = useReactFlow()
  const { zoom } = useViewport()
  const hand = useEditor((s) => s.mode === 'hand')
  const grid = useEditor((s) => s.grid)
  return (
    <div className="canvas-hud">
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
      <button type="button" className="btn sm" onClick={props.onWide}>
        {t(props.wide ? 'editor.exitWide' : 'editor.wide')}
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
        className={`btn icon sm${hand ? ' primary' : ''}`}
        aria-pressed={hand}
        aria-label={t('editor.hand')}
        title={t('editor.hand')}
        onClick={() => {
          const st = useEditor.getState()
          st.setMode(hand ? null : 'hand')
        }}
      >
        ✋
      </button>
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
