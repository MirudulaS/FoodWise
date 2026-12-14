import { useState } from 'react'
import { estimateDemand } from './recordsApi'
import { formatAmount, formatDate } from '../../lib/format'
import './records.css'

const UNITS = ['kg', 'g', 'litre', 'ml', 'pieces', 'meals']

function todayString() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10)
}

function formatNumber(value) {
  if (value === null || value === undefined) return '—'
  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
  }).format(value)
}

function shortfallOrSurplus(estimate) {
  const difference = estimate.plannedPreparation - estimate.estimatedDemand
  if (difference >= 0) {
    return {
      label: 'Potential surplus',
      value: formatNumber(estimate.potentialSurplus),
      tone: 'surplus',
    }
  }
  return {
    label: 'Potential shortfall',
    value: formatNumber(Math.abs(difference)),
    tone: 'shortfall',
  }
}

function adviceFor(e) {
  const target = Math.ceil(e.suggestedPreparationQuantity)
  const avgWaste = e.basis?.length ? e.basis.reduce((t, r) => t + r.wasted, 0) / e.basis.length : 0
  const history = `You averaged ${formatAmount(Math.round(e.estimatedDemand * 10) / 10, e.unit)} consumed and ${formatAmount(Math.round(avgWaste * 10) / 10, e.unit)} wasted across these ${e.comparableRecordCount} records.`
  if (e.plannedPreparation > target) return `Prepare ${formatAmount(target, e.unit)} instead of ${formatAmount(e.plannedPreparation, e.unit)}. ${history}`
  if (e.plannedPreparation < e.estimatedDemand) return `Your plan may fall short. Consider preparing about ${formatAmount(target, e.unit)}. ${history}`
  return `Your plan matches recent demand. ${history}`
}

export default function DemandEstimator({ token }) {
  const [form, setForm] = useState({
    mealName: '',
    selectedDate: todayString(),
    plannedPreparation: '',
    unit: 'meals',
  })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [estimate, setEstimate] = useState(null)

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: '' }))
    setError('')
  }

  function validate() {
    const nextErrors = {}
    const planned = Number(form.plannedPreparation)
    if (!form.mealName.trim()) nextErrors.mealName = 'Enter a meal name.'
    if (!form.selectedDate) nextErrors.selectedDate = 'Choose a date.'
    if (!Number.isFinite(planned) || planned <= 0) {
      nextErrors.plannedPreparation = 'Enter a planned quantity greater than zero.'
    }
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    setEstimate(null)
    if (!validate()) return

    setLoading(true)
    try {
      const result = await estimateDemand(token, {
        mealName: form.mealName.trim(),
        selectedDate: form.selectedDate,
        plannedPreparation: Number(form.plannedPreparation),
        unit: form.unit,
      })
      setEstimate(result.estimate)
    } catch (requestError) {
      setError(requestError.message)
      setErrors(requestError.fields || {})
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="records-page estimation-page">
      <div className="records-content">
        <section className="records-intro">
          <div>
            <p className="records-eyebrow">Plan with your history</p>
            <h1>Demand Estimation</h1>
            <p>Review an estimate and planned preparation before you cook.</p>
          </div>
        </section>
        {error && <p className="records-alert records-alert-error" role="alert">{error}</p>}
        <div className="estimation-layout">
          <section className="records-panel estimation-form-panel">
            <div className="records-panel-heading">
              <div>
                <p className="records-eyebrow">Preparation plan</p>
                <h2>Estimate demand</h2>
              </div>
            </div>
            <form className="records-form" onSubmit={submit} noValidate>
              <RecordField label="Food or meal" name="mealName" error={errors.mealName}>
                <input id="estimate-mealName" name="mealName" value={form.mealName} onChange={updateField} placeholder="e.g. Vegetable curry" />
              </RecordField>
              <RecordField label="Planned date" name="selectedDate" error={errors.selectedDate}>
                <input id="estimate-selectedDate" name="selectedDate" type="date" value={form.selectedDate} onChange={updateField} />
              </RecordField>
              <div className="records-form-row">
                <RecordField label="Planned preparation" name="plannedPreparation" error={errors.plannedPreparation}>
                  <input id="estimate-plannedPreparation" name="plannedPreparation" type="number" min="0" step="any" value={form.plannedPreparation} onChange={updateField} placeholder="0" />
                </RecordField>
                <RecordField label="Unit" name="unit">
                  <select id="estimate-unit" name="unit" value={form.unit} onChange={updateField}>
                    {UNITS.map((unit) => <option key={unit}>{unit}</option>)}
                  </select>
                </RecordField>
              </div>
              <button className="records-button" disabled={loading} type="submit">
                {loading ? 'Calculating…' : 'Calculate estimate'}
              </button>
            </form>
          </section>
          <section className="records-panel estimation-result-panel" aria-live="polite">
            <div className="records-panel-heading">
              <div>
                <p className="records-eyebrow">Estimate result</p>
                <h2>Preparation guidance</h2>
              </div>
              {estimate?.sufficientHistory && (
                <span className="estimate-label">Estimate</span>
              )}
            </div>
            {!estimate ? (
              <div className="records-empty estimation-placeholder">
                <h3>Enter a preparation plan</h3>
                <p>The estimate uses only prior records for the same meal and unit.</p>
              </div>
            ) : !estimate.sufficientHistory ? (
              <div className="insufficient-history">
                <span className="insufficient-icon" aria-hidden="true">i</span>
                <h3>More data is needed</h3>
                <p>{estimate.reason}</p>
                <p className="estimate-explanation">{estimate.explanation}</p>
              </div>
            ) : (
              <div>
                {(() => {
                  const surplusOrShortfall = shortfallOrSurplus(estimate)
                  return (
                <div className="estimate-summary">
                  <article>
                    <p>Estimated demand</p>
                    <strong>{formatAmount(estimate.estimatedDemand, estimate.unit)}</strong>
                  </article>
                  <article>
                    <p>Planned preparation</p>
                    <strong>{formatAmount(estimate.plannedPreparation, estimate.unit)}</strong>
                  </article>
                  <article className={`estimate-${surplusOrShortfall.tone}`}>
                    <p>{surplusOrShortfall.label}</p>
                    <strong>{surplusOrShortfall.value} {estimate.unit}</strong>
                  </article>
                  <article>
                    <p>Suggested preparation</p>
                    <strong>{formatAmount(estimate.suggestedPreparationQuantity, estimate.unit)}</strong>
                  </article>
                </div>
                  )
                })()}
                <div className="estimate-explanation">
                  <strong>How it was calculated</strong>
                  <div className="estimate-method">
                    <span>{estimate.method === 'same-weekday' ? 'Same weekday' : 'Recent prior records'}</span>
                    <span>{estimate.comparableRecordCount} {estimate.comparableRecordCount === 1 ? 'record' : 'records'} used</span>
                  </div>
                  <p>{estimate.explanation}</p>
                  {estimate.basis && (
                    <table className="estimate-basis">
                      <thead><tr><th>Date used</th><th>Consumed</th><th>Wasted</th></tr></thead>
                      <tbody>
                        {estimate.basis.map((row) => (
                          <tr key={row.date}><td>{formatDate(row.date)}</td><td>{formatAmount(row.consumed, estimate.unit)}</td><td>{formatAmount(row.wasted, estimate.unit)}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  <p className="estimate-disclaimer">{estimate.disclaimer}</p>
                </div>
                <div className="estimate-recommendation">
                  <span className="estimate-recommendation-icon" aria-hidden="true">✓</span>
                  <div>
                    <strong>Preparation recommendation</strong>
                    <p>
                      {adviceFor(estimate)}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}

function RecordField({ children, error, label, name }) {
  return (
    <div className="record-field">
      <label htmlFor={`estimate-${name}`}>{label}</label>
      {children}
      {error && <span className="record-field-error">{error}</span>}
    </div>
  )
}
