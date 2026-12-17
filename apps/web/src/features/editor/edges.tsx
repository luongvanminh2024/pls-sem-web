// Diagram arrows for React Flow, drawn from the model's own geometry (circle and box edges), not
// from React Flow handles. 🔒 Diagram lock (design/design.md): thin black arrows, measurement
// arrows out of the circle when reflective and into it when formative, and the dashed black
// moderator arrow whose tip touches the middle of the moderated path.
import type { Edge, EdgeProps } from '@xyflow/react'
import {
  circEdge,
  indicatorCentres,
  pathEnds,
  pathMid,
  placeOf,
  rectEdge,
  type Point,
} from './model'
import { useEditor } from './store'

export type MeasureEdge = Edge<{ cid: string; col: string }, 'measure'>
export type PathEdge = Edge<{ pid: string; selected: boolean }, 'path'>
export type ModEdge = Edge<{ mid: string }, 'mod'>
export type HocEdge = Edge<{ hoc: string; dim: string }, 'hoc'>

const line = (a: Point, b: Point) => ({ x1: a.x, y1: a.y, x2: b.x, y2: b.y })

/** Arrow heads (the prototype's markers: 10x10 triangle drawn at 7px). */
export function Markers() {
  const list: [string, string][] = [
    ['path', '#1A1A1A'],
    ['meas', '#1A1A1A'],
    ['mod', '#1A1A1A'],
    ['sel', '#0B5CC2'],
  ]
  return (
    <svg className="pls-markers" aria-hidden="true">
      <defs>
        {list.map(([name, color]) => (
          <marker
            key={name}
            id={`pls-${name}`}
            viewBox="0 0 10 10"
            refX={name === 'mod' ? 10 : 9}
            refY={5}
            markerWidth={7}
            markerHeight={7}
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 z" fill={color} />
          </marker>
        ))}
      </defs>
    </svg>
  )
}

export function MeasureEdgeView({ data }: EdgeProps<MeasureEdge>) {
  const doc = useEditor((s) => s.doc)
  if (!data) return null
  const c = doc.model.constructs.find((x) => x.id === data.cid)
  if (!c) return null
  const i = (c.indicators ?? []).indexOf(data.col)
  const box = indicatorCentres(doc, c)[i]
  if (!box) return null
  const centre = placeOf(doc, c.id)
  const ce = circEdge(centre, box)
  const re = rectEdge(box, centre)
  const [a, b] = c.measurement === 'formative' ? [re, ce] : [ce, re]
  return <line {...line(a, b)} className="meas" markerEnd="url(#pls-meas)" />
}

export function PathEdgeView({ data }: EdgeProps<PathEdge>) {
  const doc = useEditor((s) => s.doc)
  const hover = useEditor((s) => data !== undefined && s.hoverPath === data.pid)
  if (!data) return null
  const p = doc.model.paths.find((x) => x.id === data.pid)
  if (!p) return null
  const [a, b] = pathEnds(doc, p)
  return (
    <>
      <line
        {...line(a, b)}
        className={`path${data.selected ? ' sel' : ''}${hover ? ' hover' : ''}`}
        markerEnd={`url(#pls-${data.selected ? 'sel' : 'path'})`}
      />
      <line {...line(a, b)} className="hit" />
    </>
  )
}

export function ModEdgeView({ data }: EdgeProps<ModEdge>) {
  const doc = useEditor((s) => s.doc)
  const md = data && doc.model.moderations.find((x) => x.id === data.mid)
  const p = md && doc.model.paths.find((x) => x.id === md.path)
  if (!md || !p) return null
  const tip = pathMid(doc, p)
  const a = circEdge(placeOf(doc, md.moderator), tip)
  return (
    <>
      <line {...line(a, tip)} className="mod" markerEnd="url(#pls-mod)" />
      <line {...line(a, tip)} className="hit" />
    </>
  )
}

/** Higher-order construct to each of its dimensions (prototype: dashed blue, "sel" head). */
export function HocEdgeView({ data }: EdgeProps<HocEdge>) {
  const doc = useEditor((s) => s.doc)
  if (!data) return null
  const h = placeOf(doc, data.hoc)
  const d = placeOf(doc, data.dim)
  return (
    <line {...line(circEdge(h, d), circEdge(d, h))} className="hocl" markerEnd="url(#pls-sel)" />
  )
}
