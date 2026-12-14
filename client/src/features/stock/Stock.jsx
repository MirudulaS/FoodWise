import { useCallback, useState } from 'react'
import { api } from '../../lib/api'
import useLoad from '../../lib/useLoad'
import { formatNumber } from '../../lib/format'
import '../insights/insights.css'

const UNITS = ['kg', 'g', 'litre', 'ml', 'pieces']
const TYPE = { addition: 'Added', usage: 'Used', adjustment: 'Adjusted', deduction: 'Removed' }
const when = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function Stock({ token }) {
  const loader = useCallback(() => Promise.all([api('/stock/alerts', token), api('/stock/thresholds', token), api('/stock/movements', token)])
    .then(([a, t, m]) => ({ alerts: a.alerts, thresholds: t.thresholds, movements: m.movements })), [token])
  const { data, error, reload } = useLoad(loader)
  const [form, setForm] = useState({ name: '', unit: 'kg', minimum: '' })
  const [message, setMessage] = useState('')
  const [fields, setFields] = useState({})

  async function save(event) {
    event.preventDefault()
    setMessage(''); setFields({})
    try {
      await api('/stock/thresholds', token, { method: 'PUT', body: { name: form.name, unit: form.unit, minimum: form.minimum === '' ? NaN : Number(form.minimum) } })
      setForm({ name: '', unit: 'kg', minimum: '' }); await reload()
    } catch (e) { setMessage(e.message); setFields(e.fields || {}) }
  }
  async function remove(id) {
    try { await api(`/stock/thresholds/${id}`, token, { method: 'DELETE' }); await reload() } catch (e) { setMessage(e.message) }
  }

  if (error) return <div className="rc-page"><p className="records-alert records-alert-error" role="alert">{error}</p></div>
  if (!data) return <div className="rc-page"><p className="ov-loading">Loading stock…</p></div>

  return (
    <div className="rc-page">
      <header className="ov-hero">
        <p className="records-eyebrow">Stock control</p>
        <h1>Stock &amp; alerts</h1>
        <p>Set minimum levels per ingredient and review every stock movement.</p>
      </header>
      {message && <p className="records-alert records-alert-error" role="alert">{message}</p>}

      <div className="rc-grid">
        <section className="ov-card rc-panel" aria-label="Low-stock alerts">
          <h2>Low-stock alerts</h2>
          {data.alerts.length === 0 ? <p className="ov-muted">Every ingredient with a minimum is at or above it.</p> : (
            <ul className="ov-recs">
              {data.alerts.map((a) => (
                <li className="ov-rec ov-rec-attention" key={a.name + a.unit}>
                  <strong>{a.name} is below its minimum</strong>
                  <p>{formatNumber(a.available)} {a.unit} usable, minimum {formatNumber(a.minimum)} {a.unit} (short by {formatNumber(a.shortfall)}).</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ov-card rc-panel" aria-label="Minimum levels">
          <h2>Minimum levels</h2>
          <form className="st-form" onSubmit={save} noValidate>
            <input aria-label="Ingredient" placeholder="Ingredient (e.g. Rice)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input aria-label="Minimum quantity" type="number" min="0" step="any" placeholder="Minimum" value={form.minimum} onChange={(e) => setForm({ ...form, minimum: e.target.value })} />
            <select aria-label="Unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
            <button className="records-button" type="submit">Set</button>
          </form>
          {(fields.name || fields.minimum) && <p className="record-field-error">{fields.name || fields.minimum}</p>}
          <ul className="ov-list">
            {data.thresholds.map((t) => (
              <li key={t.id}><span>{t.name}</span><b>{formatNumber(t.minimum)} {t.unit} <button className="fi-x" type="button" onClick={() => remove(t.id)} aria-label={`Remove minimum for ${t.name}`}>×</button></b></li>
            ))}
            {data.thresholds.length === 0 && <li className="ov-muted">No minimums yet. Names and units must match inventory items.</li>}
          </ul>
        </section>
      </div>

      <section className="ov-card rc-panel" aria-label="Movement history">
        <h2>Movement history</h2>
        {data.movements.length === 0 ? <p className="ov-muted">Stock movements appear here as you add, edit, remove and use inventory.</p> : (
          <div className="fi-scroll">
            <table className="estimate-basis">
              <thead><tr><th>When</th><th>Type</th><th>Ingredient</th><th>Change</th><th>Note</th></tr></thead>
              <tbody>
                {data.movements.map((m) => (
                  <tr key={m.id}>
                    <td>{when(m.createdAt)}</td>
                    <td><span className={`rc-pill ${m.quantity > 0 ? 'rc-ok' : 'rc-short'}`}>{TYPE[m.type]}</span></td>
                    <td>{m.itemName}</td>
                    <td>{m.quantity > 0 ? '+' : ''}{formatNumber(m.quantity)} {m.unit}</td>
                    <td>{m.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
