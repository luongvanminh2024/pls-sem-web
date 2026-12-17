// The drawing area: React Flow shows the store's model; moves and selections come back here and
// go into the store (positions are kept in the model's layout, the centre of each shape).
import {
  Background,
  ReactFlow,
  SelectionMode,
  ViewportPortal,
  useReactFlow,
  type EdgeChangeset,
  type NodeChangeset,
  type NodeTypes,
  type EdgeTypes,
} from '@xyflow/react'
import {
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  addConstruct,
  addIndicators,
  addModeration,
  addPath,
  suggestName,
  indSel,
  parseSel,
  pathSel,
} from './actions'
import {
  HocEdgeView,
  Markers,
  MeasureEdgeView,
  ModEdgeView,
  PathEdgeView,
  type HocEdge,
  type MeasureEdge,
  type ModEdge,
  type PathEdge,
} from './edges'
import {
  COLUMNS_MIME,
  IH,
  IW,
  R,
  circEdge,
  indKey,
  indicatorCentres,
  pathEnds,
  pathMid,
  placeOf,
  type Doc,
  type Point,
} from './model'
import {
  ConstructNodeView,
  IndicatorNodeView,
  type ConstructNode,
  type IndicatorNode,
} from './nodes'
import { useEditor } from './store'

type AnyNode = ConstructNode | IndicatorNode
type AnyEdge = MeasureEdge | PathEdge | ModEdge | HocEdge

const nodeTypes: NodeTypes = { construct: ConstructNodeView, indicator: IndicatorNodeView }
const edgeTypes: EdgeTypes = {
  measure: MeasureEdgeView,
  path: PathEdgeView,
  mod: ModEdgeView,
  hoc: HocEdgeView,
}

/** How close (screen px) the moderator arrow must come to a path to snap to it. */
const SNAP_PATH_PX = 14
/** How far outside a circle the connect arrow still snaps to it (design.md: radius + 6). */
const SNAP_CIRCLE = 6

function buildNodes(doc: Doc, sel: Set<string>, bad: Set<string>): AnyNode[] {
  const out: AnyNode[] = []
  for (const c of doc.model.constructs) {
    const centres = indicatorCentres(doc, c)
    ;(c.indicators ?? []).forEach((col, i) => {
      const p = centres[i]
      if (!p) return
      const id = indSel(c.id, col)
      out.push({
        id,
        type: 'indicator',
        position: p,
        width: IW,
        height: IH,
        selected: sel.has(id),
        data: { cid: c.id, col, selected: sel.has(id) },
      })
    })
  }
  for (const c of doc.model.constructs) {
    out.push({
      id: c.id,
      type: 'construct',
      position: placeOf(doc, c.id),
      width: 2 * R,
      height: 2 * R,
      selected: sel.has(c.id),
      data: { selected: sel.has(c.id), bad: bad.has(c.id) },
    })
  }
  return out
}

function buildEdges(doc: Doc, sel: Set<string>): AnyEdge[] {
  const out: AnyEdge[] = []
  for (const c of doc.model.constructs) {
    for (const col of c.indicators ?? []) {
      out.push({
        id: `meas:${c.id}/${col}`,
        type: 'measure',
        source: c.id,
        target: indSel(c.id, col),
        selectable: false,
        data: { cid: c.id, col },
      })
    }
  }
  for (const p of doc.model.paths) {
    const id = pathSel(p.id)
    out.push({
      id,
      type: 'path',
      source: p.from,
      target: p.to,
      selected: sel.has(id),
      data: { pid: p.id, selected: sel.has(id) },
    })
  }
  for (const c of doc.model.constructs) {
    for (const dim of c.dimensions ?? []) {
      out.push({
        id: `hoc:${c.id}/${dim}`,
        type: 'hoc',
        source: c.id,
        target: dim,
        selectable: false,
        data: { hoc: c.id, dim },
      })
    }
  }
  for (const m of doc.model.moderations) {
    const p = doc.model.paths.find((x) => x.id === m.path)
    if (!p) continue
    out.push({
      id: `mod:${m.id}`,
      type: 'mod',
      source: m.moderator,
      target: p.to,
      selectable: false,
      data: { mid: m.id },
    })
  }
  return out
}

/** Applies select changes to the store's selection list. */
function nextSelection(sel: string[], changes: { id: string; selected: boolean }[]): string[] {
  if (!changes.length) return sel
  const set = new Set(sel)
  for (const ch of changes) {
    if (ch.selected) set.add(ch.id)
    else set.delete(ch.id)
  }
  return [...set]
}

/** Screen distance at which a dragged circle snaps to another circle's row or column. */
const ALIGN_PX = 8
const GUIDE_LEN = 100000

export function Canvas() {
  const { t } = useTranslation()
  const doc = useEditor((s) => s.doc)
  const sel = useEditor((s) => s.sel)
  const bad = useEditor((s) => s.bad)
  const mode = useEditor((s) => s.mode)
  const pending = useEditor((s) => s.pending)
  const hoverPath = useEditor((s) => s.hoverPath)
  const { screenToFlowPosition, getZoom, getViewport, setViewport } = useReactFlow()
  const [cursor, setCursor] = useState<Point | null>(null)
  // Shift/Ctrl held on the last press: a click then adds to the selection instead of replacing it
  // (read from the pointer event too, not only from React Flow's own key tracking).
  const adding = useRef(false)
  // Alignment guides while one circle is dragged near another's row or column (2.8).
  const [guides, setGuides] = useState<{ x: number | null; y: number | null }>({ x: null, y: null })
  const grid = useEditor((s) => s.grid)
  const selSet = useMemo(() => new Set(sel), [sel])
  const badSet = useMemo(() => new Set(bad), [bad])
  const nodes = useMemo(() => buildNodes(doc, selSet, badSet), [doc, selSet, badSet])
  const edges = useMemo(() => buildEdges(doc, selSet), [doc, selSet])

  const onNodesChange = (changes: NodeChangeset<AnyNode>) => {
    const st = useEditor.getState()
    const moves = changes.getByType('position').filter((c) => c.position)
    if (moves.length) {
      const movedConstructs = new Set(
        moves.filter((m) => parseSel(m.id).kind === 'construct').map((m) => m.id),
      )
      // One circle dragged on its own: snap to the row / column of another circle when close.
      const only = moves.length === 1 ? moves[0] : undefined
      // The last change (dragging false) carries the raw spot again, so it is snapped too.
      if (only?.position && movedConstructs.has(only.id)) {
        const limit = ALIGN_PX / getZoom()
        let gx: number | null = null
        let gy: number | null = null
        for (const c of st.doc.model.constructs) {
          if (c.id === only.id) continue
          const p = placeOf(st.doc, c.id)
          if (gx === null && Math.abs(p.x - only.position.x) < limit) gx = p.x
          if (gy === null && Math.abs(p.y - only.position.y) < limit) gy = p.y
        }
        only.position = { x: gx ?? only.position.x, y: gy ?? only.position.y }
        const show = only.dragging ? { x: gx, y: gy } : { x: null, y: null }
        if (show.x !== guides.x || show.y !== guides.y) setGuides(show)
      }
      const apply = (d: Doc) => {
        for (const m of moves) {
          const pos = m.position
          if (!pos) continue
          const it = parseSel(m.id)
          if (it.kind === 'construct') {
            const place = d.layout.constructs[it.id]
            if (place) {
              place.x = Math.round(pos.x)
              place.y = Math.round(pos.y)
            }
          } else if (it.kind === 'ind' && it.col && !movedConstructs.has(it.id)) {
            // A box moved on its own: keep its spot as an offset from its circle.
            const c = placeOf(d, it.id)
            d.layout.indicators ??= {}
            d.layout.indicators[indKey(it.id, it.col)] = {
              x: Math.round(pos.x - c.x),
              y: Math.round(pos.y - c.y),
            }
          }
        }
      }
      if (st.gesture) st.live(apply)
      else st.run(apply)
    }
    const picks = keepAdds(changes.getByType('select'))
    if (picks.length) st.select(nextSelection(useEditor.getState().sel, picks))
  }

  const keepAdds = <T extends { selected: boolean }>(picks: T[]) =>
    adding.current ? picks.filter((p) => p.selected) : picks

  const onEdgesChange = (changes: EdgeChangeset<AnyEdge>) => {
    const picks = keepAdds(changes.getByType('select'))
    if (picks.length) {
      const st = useEditor.getState()
      st.select(nextSelection(st.sel, picks))
    }
  }

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    const raw = e.dataTransfer.getData(COLUMNS_MIME)
    if (!raw) return
    e.preventDefault()
    const columns = JSON.parse(raw) as string[]
    const at = screenToFlowPosition({ x: e.clientX, y: e.clientY })
    const st = useEditor.getState()
    const hit = st.doc.model.constructs.find((c) => {
      const p = placeOf(st.doc, c.id)
      return Math.hypot(p.x - at.x, p.y - at.y) < R + 12
    })
    if (hit) {
      st.run((d) => {
        addIndicators(d, hit.id, columns)
      })
      st.select([hit.id])
      st.say(t('toast.indAdded', { i: columns.join(', '), c: hit.name }))
      return
    }
    let id = ''
    st.run((d) => {
      id = addConstruct(d, suggestName(d, columns, t('editor.newName')), at, columns)
    })
    st.select([id])
    st.setRenaming(id)
  }

  /** After one link the tool turns off, unless it was double-clicked (sticky). */
  const linked = () => {
    const st = useEditor.getState()
    if (st.sticky) st.setPending(null)
    else st.setMode(null)
    st.select([])
  }

  const onNodeClick = (id: string) => {
    const st = useEditor.getState()
    if (!st.mode || st.mode === 'hand' || parseSel(id).kind !== 'construct') return
    if (st.mode === 'moderate' || !st.pending) {
      st.setPending(id)
      st.select([id])
      return
    }
    if (st.pending === id) return
    const from = st.pending
    if (addPath(structuredClone(st.doc), from, id)) {
      st.run((d) => {
        addPath(d, from, id)
      })
      st.say(t('toast.pathAdded'))
    }
    linked()
  }

  const moderate = (pid: string) => {
    const st = useEditor.getState()
    const moderator = st.pending
    if (st.mode !== 'moderate' || !moderator) return
    const probe = structuredClone(st.doc)
    const why = addModeration(probe, moderator, pid)
    if (why === 'self') {
      st.say(t('toast.modSelf'))
      return
    }
    if (why) return
    st.run((d) => addModeration(d, moderator, pid))
    st.say(t('toast.modAdded'))
    linked()
  }

  /** Follows the cursor while a tool waits for its second click; snaps to circles or paths. */
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const st = useEditor.getState()
    if (!st.mode || !st.pending) {
      if (cursor) setCursor(null)
      return
    }
    const p = screenToFlowPosition({ x: e.clientX, y: e.clientY })
    setCursor(p)
    if (st.mode !== 'moderate') return
    const limit = SNAP_PATH_PX / getZoom()
    let best: string | null = null
    let bestD = limit
    for (const path of st.doc.model.paths) {
      if (path.from === st.pending || path.to === st.pending) continue
      const [a, b] = pathEnds(st.doc, path)
      const d = distToSegment(p, a, b)
      if (d < bestD) {
        bestD = d
        best = path.id
      }
    }
    st.setHoverPath(best)
  }

  const begin = () => {
    useEditor.getState().begin()
  }
  const end = () => {
    useEditor.getState().end()
    setGuides({ x: null, y: null })
  }

  // Right button (or left + right) held: move the view ourselves, with a hand cursor; React
  // Flow keeps the middle button and the hand tool.
  const panFrom = useRef<{ x: number; y: number } | null>(null)
  const panning = useEditor((s) => s.panning)
  const startPan = (e: React.PointerEvent<HTMLDivElement>) => {
    panFrom.current = { x: e.clientX, y: e.clientY }
    e.currentTarget.setPointerCapture(e.pointerId)
    useEditor.getState().setPanning(true)
    e.stopPropagation()
  }
  const movePan = (e: React.PointerEvent<HTMLDivElement>) => {
    const from = panFrom.current
    if (!from) return
    if ((e.buttons & 2) === 0) {
      stopPan()
      return
    }
    const v = getViewport()
    void setViewport({ x: v.x + e.clientX - from.x, y: v.y + e.clientY - from.y, zoom: v.zoom })
    panFrom.current = { x: e.clientX, y: e.clientY }
    e.stopPropagation()
  }
  const stopPan = () => {
    if (!panFrom.current) return
    panFrom.current = null
    useEditor.getState().setPanning(false)
  }

  return (
    <div
      className="pls-canvas"
      data-panning={panning || undefined}
      onContextMenu={(e) => {
        e.preventDefault()
      }}
      onPointerMoveCapture={(e) => {
        if (panFrom.current) movePan(e)
        else if (e.pointerType === 'mouse' && e.buttons & 2) startPan(e)
      }}
      onPointerUpCapture={(e) => {
        if (panFrom.current && (e.buttons & 2) === 0) stopPan()
      }}
      onLostPointerCapture={stopPan}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(COLUMNS_MIME)) e.preventDefault()
      }}
      onDrop={onDrop}
      onPointerMove={onPointerMove}
      onPointerDownCapture={(e) => {
        adding.current = e.shiftKey || e.ctrlKey || e.metaKey
        if (e.pointerType === 'mouse' && e.button === 2) startPan(e)
      }}
      onPointerLeave={() => {
        setCursor(null)
        useEditor.getState().setHoverPath(null)
      }}
      data-mode={mode ?? undefined}
    >
      <Markers />
      <ReactFlow<AnyNode, AnyEdge>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStart={begin}
        onNodeDragStop={end}
        onSelectionDragStart={begin}
        onSelectionDragStop={end}
        onNodeClick={(_, node) => {
          onNodeClick(node.id)
        }}
        onEdgeClick={(_, edge) => {
          if (edge.type === 'path' && edge.data) moderate(edge.data.pid)
          if (edge.type === 'mod') {
            const m = doc.model.moderations.find((x) => `mod:${x.id}` === edge.id)
            if (m) useEditor.getState().select([pathSel(m.path)])
          }
        }}
        onPaneClick={() => {
          if (hoverPath) moderate(hoverPath)
        }}
        nodesDraggable={!mode}
        elementsSelectable={!mode}
        nodeOrigin={[0.5, 0.5]}
        nodesConnectable={false}
        deleteKeyCode={null}
        multiSelectionKeyCode={['Control', 'Meta', 'Shift']}
        selectionKeyCode={null}
        selectionOnDrag={mode !== 'hand'}
        selectionMode={SelectionMode.Full}
        panOnDrag={mode === 'hand' ? true : [1]}
        zoomOnDoubleClick={false}
        onNodeDoubleClick={(_, node) => {
          const it = parseSel(node.id)
          if (it.kind !== 'ind' || !it.col || useEditor.getState().mode) return
          useEditor.getState().select([node.id])
          useEditor.getState().setRenamingCol(it.col)
        }}
        minZoom={0.4}
        maxZoom={2.5}
        fitView
        fitViewOptions={{ padding: 0.2, maxZoom: 1 }}
      >
        {grid && <Background color="#C9D9EE" gap={20} size={1.2} />}
        {(guides.x !== null || guides.y !== null) && (
          <ViewportPortal>
            <svg className="pls-guides" aria-hidden="true">
              {guides.x !== null && (
                <line x1={guides.x} y1={-GUIDE_LEN} x2={guides.x} y2={GUIDE_LEN} />
              )}
              {guides.y !== null && (
                <line x1={-GUIDE_LEN} y1={guides.y} x2={GUIDE_LEN} y2={guides.y} />
              )}
            </svg>
          </ViewportPortal>
        )}
        {(mode === 'connect' || mode === 'moderate') && pending && cursor && (
          <ViewportPortal>
            <Rubber doc={doc} mode={mode} from={pending} cursor={cursor} hoverPath={hoverPath} />
          </ViewportPortal>
        )}
      </ReactFlow>
    </div>
  )
}

function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy || 1
  const k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  return Math.hypot(p.x - (a.x + k * dx), p.y - (a.y + k * dy))
}

/**
 * Arrow from the chosen circle to the cursor (design.md "Mũi tên chạy theo chuột"). Connect: blue
 * dashed, solid once it snaps to another circle. Moderate: black dashed, tip on the path middle.
 */
function Rubber(props: {
  doc: Doc
  mode: 'connect' | 'moderate'
  from: string
  cursor: Point
  hoverPath: string | null
}) {
  const { doc, mode, from, cursor, hoverPath } = props
  const start = placeOf(doc, from)
  let tip = cursor
  let snap = false
  if (mode === 'connect') {
    const target = doc.model.constructs.find((c) => {
      if (c.id === from) return false
      const p = placeOf(doc, c.id)
      return Math.hypot(p.x - cursor.x, p.y - cursor.y) <= R + SNAP_CIRCLE
    })
    if (target) {
      const p = placeOf(doc, target.id)
      tip = circEdge(p, start, R + 2)
      snap = true
    }
  } else {
    const path = hoverPath ? doc.model.paths.find((p) => p.id === hoverPath) : undefined
    if (path) {
      tip = pathMid(doc, path)
      snap = true
    }
  }
  const a = circEdge(start, tip)
  const cls = `rubber${mode === 'moderate' ? ' mod-rubber' : ''}${snap ? ' snap' : ''}`
  return (
    <svg className="pls-rubber">
      <line
        x1={a.x}
        y1={a.y}
        x2={tip.x}
        y2={tip.y}
        className={cls}
        markerEnd={`url(#pls-${mode === 'moderate' ? 'mod' : 'sel'})`}
      />
    </svg>
  )
}
