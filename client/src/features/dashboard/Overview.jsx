import { useEffect, useState } from 'react'
import { getOverview } from './dashboardApi'
import AnalyticsCharts from './AnalyticsCharts'
import { formatAmount, formatDate } from '../../lib/format'
import './overview.css'

const fmt = (n) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(n)
const weekday = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short' })

export default function Overview({ token, user, onNavigate }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getOverview(token).then((d) => active && setData(d)).catch((e) => active && setError(e.message))
    return () => { active = false }
  }, [token])

  if (error) return <div className="ov-page"><p className="records-alert records-alert-error" role="alert">{error}</p></div>
  if (!data) return <div className="ov-page"><p className="ov-loading">Preparing your overview…</p></div>

  const main = data.byUnit[0]
  const peak = Math.max(1, ...data.trend.map((d) => d.consumed + d.wasted))
  const inv = data.inventory

  return (
    <div className="ov-page">
      <header className="ov-hero">
        <p className="records-eyebrow">A little more mindful, every day</p>
        <h1>Good to see you, {user?.name?.split(' ')[0]}.</h1>
        <p>Your last {data.windowDays} days of preparation, at a glance.</p>
      </header>

      <section className="ov-stats" aria-label="Key figures">
        <Stat label="Prepared" value={main ? `${fmt(main.prepared)} ${main.unit}` : '—'} />
        <Stat label="Consumed" value={main ? `${fmt(main.consumed)} ${main.unit}` : '—'} />
        <Stat label="Wasted" value={main ? `${fmt(main.wasted)} ${main.unit}` : '—'} note={main ? `${main.wasteRate}% of prepared` : 'No records yet'} accent />
        <Stat label="Expiring or expired" value={inv.expiring + inv.expired} note={`${inv.total} items in stock`} />
      </section>

      <div className="ov-grid">
        <section className="ov-card" aria-label="Last seven days">
          <h2>Last 7 days {data.primaryUnit && <span>({data.primaryUnit})</span>}</h2>
          <div className="ov-chart" role="img" aria-label="Consumed and wasted per day">
            {data.trend.map((d) => (
              <div className="ov-bar-col" key={d.date} title={`${d.date}: ${d.consumed} consumed, ${d.wasted} wasted`}>
                <div className="ov-bar">
                  <span className="ov-bar-waste" style={{ height: `${(d.wasted / peak) * 100}%` }} />
                  <span className="ov-bar-used" style={{ height: `${(d.consumed / peak) * 100}%` }} />
                </div>
                <small>{weekday(d.date)}</small>
              </div>
            ))}
          </div>
          <p className="ov-legend"><i /> Consumed <i className="w" /> Wasted</p>
        </section>

        <section className="ov-card" aria-label="Recommendations">
          <h2>Waste-prevention guidance</h2>
          <ul className="ov-recs">
            {data.recommendations.map((r, i) => (
              <li className={`ov-rec ov-rec-${r.severity}`} key={i}>
                <strong>{r.title}</strong>
                <p>{r.detail}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="ov-card" aria-label="Most wasted meals">
          <h2>Most wasted meals</h2>
          {data.topWasted.length === 0 ? <p className="ov-muted">No waste recorded in this period.</p> : (
            <ul className="ov-list">
              {data.topWasted.map((m) => (
                <li key={`${m.mealName}${m.unit}`}><span>{m.mealName}</span><b>{formatAmount(m.wasted, m.unit)} <em>· {m.wasteRate}%</em></b></li>
              ))}
            </ul>
          )}
        </section>

        <section className="ov-card" aria-label="Needs attention">
          <h2>Needs attention</h2>
          {data.attention.length === 0 ? <p className="ov-muted">Every ingredient is within date.</p> : (
            <ul className="ov-list">
              {data.attention.map((a) => (
                <li key={a.name + a.expiryDate}><span>{a.name}</span><b className={`expiry-badge expiry-${a.status}`}>{a.status === 'expired' ? 'Expired' : 'Expiring'} · {formatDate(a.expiryDate)}</b></li>
              ))}
            </ul>
          )}
          <button className="ov-link" type="button" onClick={() => onNavigate('inventory')}>Open inventory →</button>
        </section>
      </div>
      <AnalyticsCharts token={token} />
    </div>
  )
}

function Stat({ label, value, note, accent }) {
  return (
    <article className={accent ? 'ov-stat ov-stat-accent' : 'ov-stat'}>
      <p>{label}</p><strong>{value}</strong>{note && <small>{note}</small>}
    </article>
  )
}
