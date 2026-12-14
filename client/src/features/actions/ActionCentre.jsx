import { useCallback } from 'react'
import { api } from '../../lib/api'
import useLoad from '../../lib/useLoad'
import '../insights/insights.css'

const TAGS = { expiry: 'Expiry risk', recipe: 'Use it up', 'low-stock': 'Low stock', surplus: 'High waste', 'over-preparation': 'Over-preparation', trend: 'Demand trend' }

export default function ActionCentre({ token, onNavigate }) {
  const { data, error } = useLoad(useCallback(() => api('/dashboard/actions', token), [token]))
  if (error) return <div className="rc-page"><p className="records-alert records-alert-error" role="alert">{error}</p></div>
  if (!data) return <div className="rc-page"><p className="ov-loading">Gathering recommendations…</p></div>
  const { actions } = data
  const urgent = actions.filter((a) => a.severity === 'attention').length

  return (
    <div className="rc-page">
      <header className="ov-hero">
        <p className="records-eyebrow">Waste-prevention action centre</p>
        <h1>What to do next</h1>
        <p>{actions.length === 0 ? 'Nothing needs attention right now.' : `${urgent} need attention, ${actions.length - urgent} are suggestions. Every item says why it is shown.`}</p>
      </header>
      {actions.length === 0 && <section className="ov-card"><p className="ov-muted">Add inventory, recipes and daily records and recommendations will appear here.</p></section>}
      <ul className="fi-actions">
        {actions.map((a) => (
          <li className={`ov-card fi-action fi-sev-${a.severity}`} key={a.id}>
            <span className="fi-tag">{TAGS[a.type] || 'Insight'}</span>
            <h3>{a.title}</h3>
            <p><b>Why: </b>{a.reason}</p>
            <button className="records-button" type="button" onClick={() => onNavigate(a.action.view)}>{a.action.label} →</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
