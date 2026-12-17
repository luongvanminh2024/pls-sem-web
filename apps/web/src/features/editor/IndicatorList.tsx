// Left panel: the data columns that can be indicators. Click selects one, Ctrl+click adds,
// Shift+click selects a range; dragging one drags the whole selection onto the canvas. Columns
// already in a construct turn grey and show its name. The button is the touch-friendly way.
import { useReactFlow } from '@xyflow/react'
import { useState, type DragEvent, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { addConstruct, addIndicators, parseSel, suggestName } from './actions'
import { COLUMNS_MIME, usedColumns } from './model'
import { useEditor } from './store'

export function IndicatorList({ columns }: { columns: string[] }) {
  const { t } = useTranslation()
  const doc = useEditor((s) => s.doc)
  const sel = useEditor((s) => s.sel)
  const { screenToFlowPosition } = useReactFlow()
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [anchor, setAnchor] = useState<string | null>(null)
  const used = usedColumns(doc)
  const q = query.trim().toLowerCase()
  const shown = columns.filter((c) => c.toLowerCase().includes(q))
  const free = shown.filter((c) => !used.has(c))
  const pickedFree = picked.filter((c) => !used.has(c))
  const selectedConstructs = sel.filter((s) => parseSel(s).kind === 'construct')
  const target =
    selectedConstructs.length === 1
      ? doc.model.constructs.find((c) => c.id === selectedConstructs[0])
      : undefined

  const onClick = (e: MouseEvent, col: string) => {
    if (e.shiftKey && anchor && free.includes(anchor)) {
      const a = free.indexOf(anchor)
      const b = free.indexOf(col)
      const range = free.slice(Math.min(a, b), Math.max(a, b) + 1)
      setPicked([...new Set([...pickedFree, ...range])])
      return
    }
    setAnchor(col)
    if (e.ctrlKey || e.metaKey) {
      setPicked(
        pickedFree.includes(col) ? pickedFree.filter((x) => x !== col) : [...pickedFree, col],
      )
    } else {
      setPicked(pickedFree.length === 1 && pickedFree[0] === col ? [] : [col])
    }
  }

  const onDragStart = (e: DragEvent, col: string) => {
    const list = pickedFree.includes(col) ? columns.filter((x) => pickedFree.includes(x)) : [col]
    e.dataTransfer.setData(COLUMNS_MIME, JSON.stringify(list))
    e.dataTransfer.effectAllowed = 'copy'
    if (list.length > 1) {
      const ghost = document.createElement('div')
      ghost.className = 'drag-ghost'
      ghost.textContent = t('editor.dragN', { n: list.length })
      document.body.appendChild(ghost)
      e.dataTransfer.setDragImage(ghost, 10, 10)
      setTimeout(() => {
        ghost.remove()
      }, 0)
    }
  }

  /** Adds the picked columns to the selected construct, or makes a new one mid-canvas. */
  const addPicked = () => {
    const list = columns.filter((x) => pickedFree.includes(x))
    if (!list.length) return
    const st = useEditor.getState()
    setPicked([])
    if (target) {
      st.run((d) => {
        addIndicators(d, target.id, list)
      })
      st.say(t('toast.indAdded', { i: list.join(', '), c: target.name }))
      return
    }
    const box = document.querySelector('.pls-canvas')?.getBoundingClientRect()
    const at = box
      ? screenToFlowPosition({ x: box.left + box.width / 2, y: box.top + box.height / 2 })
      : { x: 0, y: 0 }
    let id = ''
    st.run((d) => {
      id = addConstruct(d, suggestName(d, list, t('editor.newName')), at, list)
    })
    st.select([id])
    st.setRenaming(id)
  }

  return (
    <>
      <h4>{t('editor.indicators')}</h4>
      <input
        className="input"
        value={query}
        placeholder={t('editor.search')}
        aria-label={t('editor.search')}
        onChange={(e) => {
          setQuery(e.target.value)
        }}
      />
      <div className="ind-picked">
        {pickedFree.length > 1 ? t('editor.picked', { n: pickedFree.length }) : ''}
      </div>
      {pickedFree.length > 0 && (
        <button
          type="button"
          className="btn primary sm ind-add"
          onClick={addPicked}
          title={target ? undefined : t('editor.addNewTip', { n: pickedFree.length })}
        >
          {target
            ? t('editor.addTo', { n: pickedFree.length, c: target.name })
            : t('editor.addNew', { n: pickedFree.length })}
        </button>
      )}
      <div className="ind-list">
        {shown.map((col) => {
          const owner = used.get(col)
          if (owner !== undefined) {
            return (
              <div key={col} className="ind-item used">
                {col}
                <span className="where">{owner}</span>
              </div>
            )
          }
          return (
            <div
              key={col}
              className={`ind-item${pickedFree.includes(col) ? ' picked' : ''}`}
              draggable
              role="button"
              tabIndex={0}
              onClick={(e) => {
                onClick(e, col)
              }}
              onDragStart={(e) => {
                onDragStart(e, col)
              }}
            >
              {col}
            </div>
          )
        })}
        {!columns.length && <p className="muted small">{t('editor.noColumns')}</p>}
      </div>
      <p className="muted small ind-help">{t('editor.dragHint')}</p>
    </>
  )
}
