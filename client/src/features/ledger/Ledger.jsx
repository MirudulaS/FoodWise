import { useCallback } from 'react'
import { api } from '../../lib/api'
import useLoad from '../../lib/useLoad'
import { formatAmount } from '../../lib/format'
import '../insights/insights.css'

const inr = (n) => `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(n)}`

export default function Ledger({ token }) {
  const { data, error } = useLoad(useCallback(() => api('/dashboard/ledger', token), [token]))
  if (error) return <div className="rc-page"><p className="records-alert records-alert-error" role="alert">{error}</p></div>
  if (!data) return <div className="rc-page"><p className="ov-loading">Loading the ledger…</p></div>
  const { actual: a, estimated: e, byMeal, assumptions, unpricedQuantity, windowDays } = data.ledger

  return (
    <div className="rc-page">
      <header className="ov-hero">
        <p className="records-eyebrow">Last {windowDays} days</p>
        <h1>Financial impact</h1>
        <p>What food waste has actually cost, kept separate from what we can only estimate.</p>
      </header>

      <section className="fi-section" aria-label="Actual costs">
        <h2>Actual costs <span className="fi-badge fi-actual">Actual</span></h2>
        <div className="ov-stats fi-three">
          <Figure label="Discarded food" value={inr(a.discardedFoodCost)} note="Discarded portions x recipe cost" />
          <Figure label="Expired stock" value={inr(a.expiredStockLoss)} note="Priced batches past their expiry date" />
          <Figure label="Total actual loss" value={inr(a.discardedFoodCost + a.expiredStockLoss)} note={`${inr(a.inventoryValue)} of usable stock on hand`} accent />
        </div>
      </section>

      <section className="fi-section" aria-label="Estimated values">
        <h2>Estimates <span className="fi-badge fi-est">Estimate</span></h2>
        <div className="ov-stats fi-three">
          <Figure label="Donated" value={inr(e.donatedValue)} note="Value of food given away" dashed />
          <Figure label="Repurposed" value={inr(e.repurposedValue)} note="Value of food reused" dashed />
          <Figure label="Potential saving" value={inr(e.potentialSaving)} note="If preparation had matched demand" dashed />
        </div>
        <p className="ov-muted">Diverted food (donated + repurposed) is worth about {inr(e.divertedValue)} that was kept out of the bin.</p>
      </section>

      <div className="ov-grid">
        <section className="ov-card" aria-label="Costliest wasted meals">
          <h2>Costliest discarded meals</h2>
          {byMeal.length === 0 ? <p className="ov-muted">No priced waste in this period.</p> : (
            <ul className="ov-list">
              {byMeal.map((m) => (
                <li key={m.mealName}><span>{m.mealName}<small className="fi-sub"> {formatAmount(m.discardedQuantity, 'meals')} at {inr(m.costPerPortion)}</small></span><b>{inr(m.discardedCost)}</b></li>
              ))}
            </ul>
          )}
          {unpricedQuantity > 0 && <p className="ov-muted">{unpricedQuantity} portions had no recipe price and are not valued.</p>}
        </section>
        <section className="ov-card" aria-label="How this is calculated">
          <h2>How this is calculated</h2>
          <ul className="fi-notes">{assumptions.map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
      </div>
    </div>
  )
}

function Figure({ label, value, note, accent, dashed }) {
  return (
    <article className={`ov-stat${accent ? ' ov-stat-accent' : ''}${dashed ? ' fi-dashed' : ''}`}>
      <p>{label}</p><strong>{value}</strong><small>{note}</small>
    </article>
  )
}
