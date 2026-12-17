// The drawing area: React Flow shows the store's model; moves and selections come back here and
// go into the store (positions are kept in the model's layout, the centre of each shape).
import {
  Background,
  ReactFlow,
  SelectionMode,
  useReactFlow,
  type EdgeChangeset,
  type NodeChangeset,
  type NodeTypes,
  type EdgeTypes,
} from '@xyflow/react'
import { useMemo, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { addConstruct, addIndicators, freeName, indSel, parseSel, pathSel } from './actions'
import {
  Markers,
  MeasureEdgeView,
  ModEdgeView,
  PathEdgeView,
  type MeasureEdge,
  type ModEdge,
  type PathEdge,
} from './edges'
import { COLUMNS_MIME, IH, IW, R, indKey, indicatorCentres, placeOf, type Doc } from './model'
import {
  ConstructNodeView,
  IndicatorNodeView,
  type ConstructNode,
  type IndicatorNode,
} from './nodes'
import { useEditor } from './store'

type AnyNode = ConstructNode | IndicatorNode
type AnyEdge = MeasureEdge | PathEdge | ModEdge

const nodeTypes: NodeTypes = { construct: ConstructNodeView, indicator: IndicatorNodeView }
const edgeTypes: EdgeTypes = { measure: MeasureEdgeView, path: PathEdgeView, mod: ModEdgeView }

function buildNodes(doc: Doc, sel: Set<string>): AnyNode[] {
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
      data: { selected: sel.has(c.id) },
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

export function Canvas() {
  const { t } = useTranslation()
  const doc = useEditor((s) => s.doc)
  const sel = useEditor((s) => s.sel)
  const { screenToFlowPosition } = useReactFlow()
  const selSet = useMemo(() => new Set(sel), [sel])
  const nodes = useMemo(() => buildNodes(doc, selSet), [doc, selSet])
  const edges = useMemo(() => buildEdges(doc, selSet), [doc, selSet])

  const onNodesChange = (changes: NodeChangeset<AnyNode>) => {
    const st = useEditor.getState()
    const moves = changes.getByType('position').filter((c) => c.position)
    if (moves.length) {
      const movedConstructs = new Set(
        moves.filter((m) => parseSel(m.id).kind === 'construct').map((m) => m.id),
      )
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
    const picks = changes.getByType('select')
    if (picks.length) st.select(nextSelection(useEditor.getState().sel, picks))
  }

  const onEdgesChange = (changes: EdgeChangeset<AnyEdge>) => {
    const picks = changes.getByType('select')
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
      id = addConstruct(d, freeName(d, t('editor.newName')), at, columns)
    })
    st.select([id])
    st.setRenaming(id)
  }

  const begin = () => {
    useEditor.getState().begin()
  }
  const end = () => {
    useEditor.getState().end()
  }

  return (
    <div
      className="pls-canvas"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(COLUMNS_MIME)) e.preventDefault()
      }}
      onDrop={onDrop}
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
        nodeOrigin={[0.5, 0.5]}
        nodesConnectable={false}
        deleteKeyCode={null}
        multiSelectionKeyCode={['Control', 'Meta', 'Shift']}
        selectionOnDrag
        selectionMode={SelectionMode.Partial}
        panOnDrag={[1, 2]}
        zoomOnDoubleClick={false}
        minZoom={0.4}
        maxZoom={2.5}
        fitView
        fitViewOptions={{ padding: 0.2, maxZoom: 1 }}
      >
        <Background color="#C9D9EE" gap={20} size={1.2} />
      </ReactFlow>
    </div>
  )
}
