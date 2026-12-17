// Right panel, "Properties" tab: what is selected and what can be changed about it.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { deleteSelection, parseSel, removeIndicator, renameConstruct, setSide } from './actions'
import { sideOf, type Construct, type Measurement, type Side } from './model'
import { useEditor } from './store'
import { ColumnData } from './ColumnData'
import type { EditorSource } from './source'

const SIDES: Side[] = ['left', 'top', 'right', 'bottom']

export function PropsPanel(props: {
  source: EditorSource
  reload: () => Promise<void>
  onEditData?: () => void
}) {
  const { t } = useTranslation()
  const doc = useEditor((s) => s.doc)
  const sel = useEditor((s) => s.sel)
  const remove = () => {
    const st = useEditor.getState()
    st.run((d) => {
      deleteSelection(d, st.sel)
    })
    st.select([])
    st.say(t('toast.deleted'))
  }

  if (!sel.length) {
    return (
      <>
        <p className="muted">{t('props.none')}</p>
        <div className="note">{t('props.tips')}</div>
      </>
    )
  }
  if (sel.length > 1) {
    return (
      <>
        <p>
          <b>{t('props.multiItems', { n: sel.length })}</b>
        </p>
        <p className="muted small">{t('props.groupHint')}</p>
        <button type="button" className="btn danger sm" onClick={remove}>
          {t('props.deleteSel')}
        </button>
      </>
    )
  }
  const first = sel[0] ?? ''
  const it = parseSel(first)
  if (it.kind === 'path') {
    const p = doc.model.paths.find((x) => x.id === it.id)
    if (!p) return null
    const name = (id: string) => doc.model.constructs.find((c) => c.id === id)?.name ?? id
    return (
      <>
        <h4>{t('props.path')}</h4>
        <p className="strong">
          {name(p.from)} → {name(p.to)}
        </p>
        {doc.model.moderations
          .filter((m) => m.path === p.id)
          .map((m) => (
            <div key={m.id} className="alert info">
              <span className="ico">⇢</span>
              <div>
                {t('props.moderatedBy', { m: name(m.moderator) })}{' '}
                <button
                  type="button"
                  className="linklike"
                  onClick={() => {
                    useEditor.getState().run((d) => {
                      d.model.moderations = d.model.moderations.filter((x) => x.id !== m.id)
                    })
                  }}
                >
                  {t('props.removeMod')}
                </button>
              </div>
            </div>
          ))}
        <button type="button" className="btn danger sm" onClick={remove}>
          {t('props.deletePath')}
        </button>
      </>
    )
  }
  if (it.kind === 'ind') {
    const owner = doc.model.constructs.find((c) => c.id === it.id)
    return (
      <>
        <h4>{t('props.ind')}</h4>
        <p className="strong">{it.col}</p>
        <p className="muted small">{t('props.indOf', { c: owner?.name ?? '' })}</p>
        <ColumnData
          key={it.col}
          source={props.source}
          col={it.col ?? ''}
          onSaved={props.reload}
          onOpenFull={props.onEditData}
        />
        <button type="button" className="btn danger sm" onClick={remove}>
          {t('props.remove')}
        </button>
      </>
    )
  }
  const c = doc.model.constructs.find((x) => x.id === it.id)
  if (!c) return null
  const dimNames = (c.dimensions ?? []).map(
    (d) => doc.model.constructs.find((x) => x.id === d)?.name ?? d,
  )
  return (
    <ConstructProps key={c.id} c={c} side={sideOf(doc, c.id)} dims={dimNames} onDelete={remove} />
  )
}

function ConstructProps(props: { c: Construct; side: Side; dims: string[]; onDelete: () => void }) {
  const { c, side, dims, onDelete } = props
  const { t } = useTranslation()
  const [name, setName] = useState(c.name)
  const [shownFor, setShownFor] = useState(c.name)
  if (shownFor !== c.name) {
    // The name changed on the diagram: show the new one.
    setShownFor(c.name)
    setName(c.name)
  }
  const st = useEditor.getState
  const saveName = () => {
    if (name.trim() === c.name) return
    const probe = structuredClone(st().doc)
    const err = renameConstruct(probe, c.id, name)
    if (err) {
      if (err === 'taken') st().say(t('toast.nameTaken', { n: name.trim() }))
      setName(c.name)
      return
    }
    st().run((d) => renameConstruct(d, c.id, name))
  }
  const setMode = (m: Measurement) => {
    st().run((d) => {
      const x = d.model.constructs.find((y) => y.id === c.id)
      if (x) x.measurement = m
    })
  }
  const inds = c.indicators ?? []

  return (
    <div className="stack">
      <div className="field">
        <label htmlFor="prop-name">{t('props.name')}</label>
        <input
          id="prop-name"
          className="input"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
          }}
          onBlur={saveName}
          onKeyDown={(e) => {
            if (e.key === 'Enter') saveName()
          }}
        />
      </div>
      {c.type === 'higher_order' && (
        <div className="alert info">
          <span className="ico">◎</span>
          <div>{t('props.hocOf', { list: dims.join(', ') })}</div>
        </div>
      )}
      <div className="field">
        <label>{t('props.mode')}</label>
        <div className="seg">
          {(['reflective', 'formative'] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={c.measurement === m ? 'on' : ''}
              onClick={() => {
                setMode(m)
              }}
            >
              {t(`props.${m}`)}
            </button>
          ))}
        </div>
        <div className="hint">
          {t(c.measurement === 'formative' ? 'props.formHint' : 'props.reflHint')}
        </div>
      </div>
      {c.type === 'first_order' && (
        <div className="field">
          <label>{t('props.indicators', { n: inds.length })}</label>
          {inds.length ? (
            <ul className="prop-list">
              {inds.map((col) => (
                <li key={col}>
                  {col}
                  <button
                    type="button"
                    title={t('props.remove')}
                    aria-label={`${t('props.remove')}: ${col}`}
                    onClick={() => {
                      st().run((d) => {
                        removeIndicator(d, c.id, col)
                      })
                    }}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="alert err">
              <span className="ico">⛔</span>
              <div>{t('val.noInd', { c: c.name })}</div>
            </div>
          )}
        </div>
      )}
      {c.type === 'first_order' && (
        <div className="field">
          <label>{t('props.side')}</label>
          <div className="seg">
            {SIDES.map((s) => (
              <button
                key={s}
                type="button"
                className={side === s ? 'on' : ''}
                onClick={() => {
                  st().run((d) => {
                    setSide(d, c.id, s)
                  })
                }}
              >
                {t(`side.${s}`)}
              </button>
            ))}
          </div>
        </div>
      )}
      <button type="button" className="btn danger sm" onClick={onDelete}>
        {t('props.deleteC')}
      </button>
    </div>
  )
}
