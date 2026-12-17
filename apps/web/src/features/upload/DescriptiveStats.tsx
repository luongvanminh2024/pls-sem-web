// 1.12 Descriptive statistics of the data as R read it (after the saved edits, empty cells
// left out, not filled with the mean). R computes every number (rule "R first"): skewness and
// kurtosis use the small-sample correction of SPSS and Excel; this file only lays them out.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { CategoryStats, ColumnStats, NumericStats } from '../../shared/api/uploads'

interface Props {
  stats: ColumnStats[]
  hidden: string[]
}

export function DescriptiveStats({ stats, hidden }: Props) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const f3 = new Intl.NumberFormat(i18n.resolvedLanguage, {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  })
  const f1 = new Intl.NumberFormat(i18n.resolvedLanguage, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const num = (v: number | null) => (v === null ? '–' : f3.format(v))
  const shown = stats.filter((s) => !hidden.includes(s.name))
  const numeric = shown.filter((s): s is NumericStats => s.kind === 'numeric')
  const category = shown.filter((s): s is CategoryStats => s.kind === 'category')

  return (
    <section className="card card-pad stack" aria-labelledby="desc-title">
      <div className="row wrap">
        <h3 id="desc-title">{t('desc.title')}</h3>
        <span className="badge">{t('desc.count', { n: numeric.length, c: category.length })}</span>
        <span className="spacer" />
        <button
          type="button"
          className="btn sm"
          aria-expanded={open}
          onClick={() => {
            setOpen(!open)
          }}
        >
          {open ? t('desc.hide') : t('desc.show')}
        </button>
      </div>
      <p className="muted small">{t('desc.note')}</p>
      {open && numeric.length > 0 && (
        <>
          <h4>{t('desc.numericTitle')}</h4>
          <div className="table-wrap">
            <table className="data desc">
              <thead>
                <tr>
                  <th>{t('desc.col')}</th>
                  <th>{t('desc.n')}</th>
                  <th>{t('desc.missing')}</th>
                  <th>{t('desc.mean')}</th>
                  <th>{t('desc.sd')}</th>
                  <th>{t('desc.min')}</th>
                  <th>{t('desc.max')}</th>
                  <th>{t('desc.skew')}</th>
                  <th>{t('desc.kurt')}</th>
                </tr>
              </thead>
              <tbody>
                {numeric.map((s) => (
                  <tr key={s.name}>
                    <th scope="row">{s.name}</th>
                    <td>{s.n}</td>
                    <td>{s.missing}</td>
                    <td>{num(s.mean)}</td>
                    <td>{num(s.sd)}</td>
                    <td>{num(s.min)}</td>
                    <td>{num(s.max)}</td>
                    <td
                      title={
                        s.se_skewness === null ? undefined : t('desc.se', { v: num(s.se_skewness) })
                      }
                    >
                      {num(s.skewness)}
                    </td>
                    <td
                      title={
                        s.se_kurtosis === null ? undefined : t('desc.se', { v: num(s.se_kurtosis) })
                      }
                    >
                      {num(s.kurtosis)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {open && category.length > 0 && (
        <>
          <h4>{t('desc.catTitle')}</h4>
          <div className="desc-cats">
            {category.map((s) => (
              <div key={s.name} className="table-wrap">
                <table className="data desc">
                  <caption>
                    {s.name}{' '}
                    <span className="muted small">
                      {t('desc.catSub', { n: s.n, m: s.missing, k: s.n_levels })}
                    </span>
                  </caption>
                  <thead>
                    <tr>
                      <th>{t('desc.value')}</th>
                      <th>{t('desc.count2')}</th>
                      <th>{t('desc.pct')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.levels.map((l) => (
                      <tr key={l.value}>
                        <th scope="row">{l.value}</th>
                        <td>{l.count}</td>
                        <td>{f1.format(l.percent)}</td>
                      </tr>
                    ))}
                    {s.n_levels > s.levels.length && (
                      <tr>
                        <td colSpan={3} className="muted small">
                          {t('upload.andMore', { n: s.n_levels - s.levels.length })}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
