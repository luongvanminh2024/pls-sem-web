// The model drawn again with R's numbers on it (prototype renderDiagram with results): path
// coefficients on the arrows, loadings on the measurement arrows, R² inside the circles.
// 🔒 Diagram lock (design/design.md): same circle, boxes, arrows and classes as the editor.
import type { ReactNode } from 'react'
import {
  IH,
  IW,
  R,
  circEdge,
  indicatorCentres,
  nameOffset,
  pathEnds,
  pathMid,
  placeOf,
  rectEdge,
  type Doc,
  type Point,
} from '../editor/model'
import { fmt, type OverlayBlock } from './result'

const line = (a: Point, b: Point) => ({ x1: a.x, y1: a.y, x2: b.x, y2: b.y })

/** Box around everything drawn (prototype bbox), with a margin. */
function viewBox(doc: Doc): string {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  const add = (p: Point, w: number, h: number) => {
    x0 = Math.min(x0, p.x - w)
    y0 = Math.min(y0, p.y - h)
    x1 = Math.max(x1, p.x + w)
    y1 = Math.max(y1, p.y + h)
  }
  for (const c of doc.model.constructs) {
    const at = placeOf(doc, c.id)
    add(at, R + 30, R + 30)
    const n = nameOffset(doc, c.id)
    add({ x: at.x + n.x, y: at.y + n.y }, 60, 14)
    for (const b of indicatorCentres(doc, c)) add(b, IW / 2, IH / 2)
  }
  if (x0 > x1) return '0 0 960 560'
  const pad = 24
  return [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad].map(String).join(' ')
}

export function ResultDiagram({ doc, overlay }: { doc: Doc; overlay?: OverlayBlock }) {
  const { constructs, paths, moderations } = doc.model
  const lines: ReactNode[] = []
  const boxes: ReactNode[] = []
  const labels: ReactNode[] = []
  const circles: ReactNode[] = []

  for (const c of constructs) {
    const centre = placeOf(doc, c.id)
    indicatorCentres(doc, c).forEach((box, i) => {
      const col = (c.indicators ?? [])[i] ?? ''
      const ce = circEdge(centre, box)
      const re = rectEdge(box, centre)
      const [a, b] = c.measurement === 'formative' ? [re, ce] : [ce, re]
      lines.push(
        <line
          key={`m-${c.id}-${col}`}
          {...line(a, b)}
          className="meas"
          markerEnd="url(#res-meas)"
        />,
      )
      boxes.push(
        <g key={`i-${c.id}-${col}`} className="indicator">
          <rect x={box.x - IW / 2} y={box.y - IH / 2} width={IW} height={IH} />
          <text x={box.x} y={box.y}>
            {col}
          </text>
        </g>,
      )
      const v = overlay?.indicators[c.id]?.[col]?.estimate
      if (typeof v === 'number')
        labels.push(
          <g key={`l-${c.id}-${col}`} className="llabel">
            <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2}>
              {fmt(v)}
            </text>
          </g>,
        )
    })
    for (const dim of c.dimensions ?? []) {
      const d = placeOf(doc, dim)
      lines.push(
        <line
          key={`h-${c.id}-${dim}`}
          {...line(circEdge(centre, d), circEdge(d, centre))}
          className="hocl"
          markerEnd="url(#res-sel)"
        />,
      )
    }
  }

  for (const p of paths) {
    const [a, b] = pathEnds(doc, p)
    lines.push(
      <line key={`p-${p.id}`} {...line(a, b)} className="path" markerEnd="url(#res-path)" />,
    )
    const v = overlay?.paths[p.id]?.estimate
    if (typeof v === 'number') {
      const first = moderations.some((m) => m.path === p.id) ? 0.3 : 0.5
      // A path that runs behind another circle would put its number on that circle (and over
      // its R²): slide the number along the arrow to the nearest free spot.
      const others = constructs
        .filter((c) => c.id !== p.from && c.id !== p.to)
        .map((c) => placeOf(doc, c.id))
      const free = (t: number) => {
        const x = a.x + (b.x - a.x) * t
        const y = a.y + (b.y - a.y) * t
        return others.every((o) => Math.hypot(o.x - x, o.y - y) > R + 12)
      }
      const at = [first, 0.35, 0.65, 0.25, 0.75, 0.15, 0.85].find((t) => free(t)) ?? first
      labels.push(
        <g key={`e-${p.id}`} className="elabel sig">
          <text x={a.x + (b.x - a.x) * at} y={a.y + (b.y - a.y) * at}>
            {fmt(v)}
          </text>
        </g>,
      )
    }
  }

  for (const md of moderations) {
    const p = paths.find((x) => x.id === md.path)
    if (!p) continue
    const tip = pathMid(doc, p)
    const a = circEdge(placeOf(doc, md.moderator), tip)
    lines.push(
      <line key={`d-${md.id}`} {...line(a, tip)} className="mod" markerEnd="url(#res-mod)" />,
    )
    const v = overlay?.moderations[md.id]?.estimate
    if (typeof v === 'number') {
      const txt = fmt(v)
      const w = txt.length * 7.2 + 12
      const bx = a.x + (tip.x - a.x) * 0.45
      const by = a.y + (tip.y - a.y) * 0.45
      labels.push(
        <g key={`x-${md.id}`} className="interaction">
          <rect x={bx - w / 2} y={by - 11} width={w} height={22} />
          <text x={bx} y={by + 1}>
            {txt}
          </text>
        </g>,
      )
    }
  }

  for (const c of constructs) {
    const at = placeOf(doc, c.id)
    const n = nameOffset(doc, c.id)
    const r2 = overlay?.constructs[c.id]?.r2
    const hoc = c.type === 'higher_order'
    circles.push(
      <g key={`c-${c.id}`} className={`construct${hoc ? ' hoc' : ''}`}>
        {hoc && <circle cx={at.x} cy={at.y} r={R + 5} className="ring" />}
        <circle cx={at.x} cy={at.y} r={R} className="body" />
        <text x={at.x + n.x} y={at.y + n.y} className="name">
          {c.name}
        </text>
        {typeof r2 === 'number' && (
          <text x={at.x} y={at.y + 1} className="r2">
            {fmt(r2)}
          </text>
        )}
      </g>,
    )
  }

  const markers: [string, string][] = [
    ['path', '#1A1A1A'],
    ['meas', '#1A1A1A'],
    ['mod', '#1A1A1A'],
    ['sel', '#0B5CC2'],
  ]
  return (
    <svg
      className="results-svg"
      viewBox={viewBox(doc)}
      role="img"
      aria-label={doc.model.constructs.map((c) => c.name).join(', ')}
    >
      <defs>
        {markers.map(([n, color]) => (
          <marker
            key={n}
            id={`res-${n}`}
            viewBox="0 0 10 10"
            refX={n === 'mod' ? 10 : 9}
            refY={5}
            markerWidth={7}
            markerHeight={7}
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 z" fill={color} />
          </marker>
        ))}
      </defs>
      <g>{lines}</g>
      <g>
        {boxes}
        {circles}
      </g>
      <g>{labels}</g>
    </svg>
  )
}
