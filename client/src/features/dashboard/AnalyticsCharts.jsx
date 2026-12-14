import { useCallback } from 'react'
import { api } from '../../lib/api'
import useLoad from '../../lib/useLoad'
import { formatDate } from '../../lib/format'
import '../insights/insights.css'

const inr = (n) => `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n)}`

function Pairs({ rows, a, b, format }) {
  const peak = Math.max(1, ...rows.flatMap((r) => [r[a], r[b]]))
  return (
    <div className="an-cols" style={{ gridTemplateColumns: `repeat(${rows.length}, 1fr)` }} role="img" aria-label="Weekly comparison">
      {rows.map((r) => (
        <div className="an-col" key={r.start} title={`Week of ${formatDate(r.start)}: ${format(r[a])} vs ${format(r[b])}`}>
          <div className="an-pair"><span className="an-solid" style={{ height: `${(r[a] / peak) * 100}%` }} /><span className="an-soft" style={{ height: `${(r[b] / peak) * 100}%` }} /></div>
          <small>{formatDate(r.start).replace(/ \d{4}$/, '')}</small>
        </div>
      ))}
    </div>
  )
}

function HBars({ rows, value, format, empty }) {
  if (!rows.length) return <p className="ov-muted">{empty}</p>
  const peak = Math.max(1, ...rows.map(value))
  return (
    <ul className="an-hbars">
      {rows.map((r) => (
        <li key={r.label}><span>{r.label}</span><i><em style={{ width: `${(value(r) / peak) * 100}%` }} /></i><b>{format(r)}</b></li>
      ))}
    </ul>
  )
}

const Legend = ({ a, b }) => <p className="ov-legend"><i /> {a} <i className="w" /> {b}</p>
const delta = (cur, prev, goodWhenUp) => {
  if (cur == null || prev == null) return null
  const d = Math.round((cur - prev) * 10) / 10
  if (d === 0) return 'No change vs previous 30 days'
  return `${d > 0 ? '▲' : '▼'} ${Math.abs(d)} pts vs previous 30 days${(d > 0) === goodWhenUp ? ' (better)' : ' (worse)'}`
}

export default function AnalyticsCharts({ token }) {
  const { data, error } = useLoad(useCallback(() => api('/dashboard/analytics', token), [token]))
  if (error) return <p className="records-alert records-alert-error" role="alert">{error}</p>
  if (!data) return null
  const { weekly, mealWaste, slotWaste, usage, prevention: p, excludedRecords } = data.analytics
  const c = p.current

  return (
    <section className="an-wrap" aria-label="Analytics">
      <h2 className="an-title">Analytics</h2>
      <div className="ov-grid">
        <article className="ov-card"><h2>Weekly waste trend <span>(portions)</span></h2><Pairs rows={weekly} a="discarded" b="diverted" format={(n) => `${n} portions`} /><Legend a="Discarded" b="Donated / repurposed" /></article>
        <article className="ov-card"><h2>Financial impact <span>(₹ per week)</span></h2><Pairs rows={weekly} a="wasteCost" b="divertedValue" format={inr} /><Legend a="Waste cost (actual)" b="Diverted value (estimate)" /></article>
        <article className="ov-card"><h2>Meal-wise waste <span>(30 days)</span></h2><HBars rows={mealWaste} value={(r) => r.discarded} format={(r) => `${r.discarded} · ${r.rate}%`} empty="No discarded food recorded." />
          <h3 className="an-sub">By meal slot</h3><HBars rows={slotWaste} value={(r) => r.discarded} format={(r) => `${r.discarded} · ${r.rate}%`} empty="No slot data yet." /></article>
        <article className="ov-card"><h2>Inventory usage <span>(30 days)</span></h2><HBars rows={usage} value={(r) => r.quantity} format={(r) => `${r.quantity} ${r.unit}`} empty="Usage is logged when you confirm a recipe preparation." /></article>
        <article className="ov-card an-wide"><h2>Prevention performance <span>(30 days)</span></h2>
          <div className="ov-stats an-two">
            <div className="ov-stat"><p>Diversion rate</p><strong>{c.diversionRate == null ? '—' : `${c.diversionRate}%`}</strong><small>{delta(c.diversionRate, p.previous?.diversionRate, true) || 'Share of surplus donated or repurposed'}</small></div>
            <div className="ov-stat"><p>Waste rate</p><strong>{c.wasteRate == null ? '—' : `${c.wasteRate}%`}</strong><small>{delta(c.wasteRate, p.previous?.wasteRate, false) || 'Discarded share of prepared food'}</small></div>
          </div>
        </article>
      </div>
      {excludedRecords > 0 && <p className="ov-muted">{excludedRecords} records in other units (kg, litres…) are left out of these portion-based charts.</p>}
    </section>
  )
}
