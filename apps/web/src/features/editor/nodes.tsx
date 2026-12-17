// Diagram nodes for React Flow. 🔒 Diagram lock (design/design.md): a filled blue circle of radius
// 44 with the bold name under it, and a 70x30 yellow box without a border. The shapes are SVG with
// the same classes as the prototype's renderDiagram, so editor.css can reuse its rules.
import { Handle, Position, useReactFlow, type Node, type NodeProps } from '@xyflow/react'
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { renameConstruct } from './actions'
import { IH, IW, R, nameOffset } from './model'
import { useEditor } from './store'

export type ConstructNode = Node<{ selected: boolean; bad: boolean }, 'construct'>
export type IndicatorNode = Node<{ cid: string; col: string; selected: boolean }, 'indicator'>

/** Edges need a handle on each node; it is never shown or used for connecting. */
const hiddenHandle = (
  <>
    <Handle type="source" position={Position.Top} className="pls-handle" isConnectable={false} />
    <Handle type="target" position={Position.Top} className="pls-handle" isConnectable={false} />
  </>
)

const DRAG_PX = 4

/** Blue circle; its name can be dragged (more than 4 px) or clicked to type a new one. */
export function ConstructNodeView({ id, data }: NodeProps<ConstructNode>) {
  const doc = useEditor((s) => s.doc)
  const construct = doc.model.constructs.find((c) => c.id === id)
  const offset = nameOffset(doc, id)
  const renaming = useEditor((s) => s.renaming === id)
  const { getZoom } = useReactFlow()
  if (!construct) return null
  const hoc = construct.type === 'higher_order'

  const onNameDown = (e: ReactPointerEvent<SVGTextElement>) => {
    // With a tool on, a click on the name counts as a click on the circle.
    if (e.button !== 0 || useEditor.getState().mode) return
    e.stopPropagation()
    const st = useEditor.getState()
    const start = { x: e.clientX, y: e.clientY }
    const from = nameOffset(st.doc, id)
    let moved = false
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - start.x
      const dy = ev.clientY - start.y
      if (!moved && Math.hypot(dx, dy) < DRAG_PX) return
      if (!moved) {
        moved = true
        useEditor.getState().begin()
      }
      const z = getZoom()
      useEditor.getState().live((doc) => {
        const place = doc.layout.constructs[id]
        if (place) place.label_offset = { x: from.x + dx / z, y: from.y + dy / z }
      })
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      if (moved) useEditor.getState().end()
      else useEditor.getState().setRenaming(id)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <div className="pls-node-construct">
      {hiddenHandle}
      <svg
        className="pls-svg"
        width={2 * R}
        height={2 * R}
        viewBox={`${String(-R)} ${String(-R)} ${String(2 * R)} ${String(2 * R)}`}
      >
        <g
          className={`construct${hoc ? ' hoc' : ''}${data.selected ? ' sel' : ''}${data.bad ? ' bad' : ''}`}
        >
          {hoc && <circle r={R + 5} className="ring" />}
          <circle r={R} className="body" />
          {!renaming && (
            <text
              x={offset.x}
              y={offset.y}
              className="name movable nodrag"
              onPointerDown={onNameDown}
            >
              {construct.name}
            </text>
          )}
        </g>
      </svg>
      {renaming && <NameInput id={id} name={construct.name} x={offset.x} y={offset.y} />}
    </div>
  )
}

/** Text box laid over the name: Enter or clicking elsewhere saves, Esc cancels. */
function NameInput({ id, name, x, y }: { id: string; name: string; x: number; y: number }) {
  const { t } = useTranslation()
  const [value, setValue] = useState(name)
  const ref = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  useEffect(() => {
    ref.current?.focus()
    ref.current?.select()
  }, [])

  const finish = (save: boolean) => {
    if (done.current) return
    done.current = true
    const st = useEditor.getState()
    st.setRenaming(null)
    if (!save || value.trim() === name) return
    const probe = structuredClone(st.doc)
    const err = renameConstruct(probe, id, value)
    if (err === 'taken') st.say(t('toast.nameTaken', { n: value.trim() }))
    if (err) return
    st.run((doc) => renameConstruct(doc, id, value))
  }

  const width = Math.max(110, value.length * 9 + 40)
  return (
    <input
      ref={ref}
      className="inline-edit nodrag nopan"
      value={value}
      aria-label={t('props.name')}
      style={{ left: R + x - width / 2, top: R + y - 15, width }}
      onChange={(e) => {
        setValue(e.target.value)
      }}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') finish(true)
        if (e.key === 'Escape') finish(false)
      }}
      onBlur={() => {
        finish(true)
      }}
    />
  )
}

/** Yellow box with the column name. */
export function IndicatorNodeView({ data }: NodeProps<IndicatorNode>) {
  return (
    <div className="pls-node-indicator">
      {hiddenHandle}
      <svg
        className="pls-svg"
        width={IW}
        height={IH}
        viewBox={`${String(-IW / 2)} ${String(-IH / 2)} ${String(IW)} ${String(IH)}`}
      >
        <g className={`indicator editable${data.selected ? ' sel' : ''}`}>
          <rect x={-IW / 2} y={-IH / 2} width={IW} height={IH} />
          <text>{data.col}</text>
        </g>
      </svg>
    </div>
  )
}
