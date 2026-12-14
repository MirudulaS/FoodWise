import { useEffect, useState } from 'react'
import {
  createDailyRecord,
  deleteDailyRecord,
  getDailyRecords,
  updateDailyRecord,
} from './recordsApi'
import { formatAmount, formatDate } from '../../lib/format'
import './records.css'

const UNITS = ['kg', 'g', 'litre', 'ml', 'pieces', 'meals']

function todayString() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10)
}

function emptyForm() {
  return {
    mealName: '',
    date: todayString(),
    preparedQuantity: '',
    consumedQuantity: '',
    wastedQuantity: '',
    donatedQuantity: '',
    repurposedQuantity: '',
    mealSlot: '',
    unit: 'meals',
  }
}


export default function RecordsDashboard({ token }) {
  const [records, setRecords] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function refresh() {
    const result = await getDailyRecords(token)
    setRecords(result.records)
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    getDailyRecords(token)
      .then((result) => {
        if (active) setRecords(result.records)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token])

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: '' }))
    setError('')
  }

  function validate() {
    const nextErrors = {}
    const prepared = Number(form.preparedQuantity)
    const consumed = Number(form.consumedQuantity)
    const wasted = Number(form.wastedQuantity)
    const donated = Number(form.donatedQuantity || 0)
    const repurposed = Number(form.repurposedQuantity || 0)

    if (!form.mealName.trim()) nextErrors.mealName = 'Enter a meal or food name.'
    if (!form.date) nextErrors.date = 'Choose a date.'
    if (!Number.isFinite(prepared) || prepared < 0) {
      nextErrors.preparedQuantity = 'Prepared quantity must be zero or greater.'
    }
    if (!Number.isFinite(consumed) || consumed < 0) {
      nextErrors.consumedQuantity = 'Consumed quantity must be zero or greater.'
    }
    if (!Number.isFinite(wasted) || wasted < 0) {
      nextErrors.wastedQuantity = 'Wasted quantity must be zero or greater.'
    }
    if (!Number.isFinite(donated) || donated < 0) nextErrors.donatedQuantity = 'Donated quantity must be zero or greater.'
    if (!Number.isFinite(repurposed) || repurposed < 0) nextErrors.repurposedQuantity = 'Repurposed quantity must be zero or greater.'
    if (
      Number.isFinite(prepared) &&
      Number.isFinite(consumed) &&
      Number.isFinite(wasted) &&
      consumed + wasted + donated + repurposed > prepared
    ) {
      nextErrors.consumedQuantity = 'Consumed, discarded, donated and repurposed cannot exceed prepared.'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function submitForm(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!validate()) return

    const payload = {
      mealName: form.mealName.trim(),
      date: form.date,
      preparedQuantity: Number(form.preparedQuantity),
      consumedQuantity: Number(form.consumedQuantity),
      wastedQuantity: Number(form.wastedQuantity),
      donatedQuantity: Number(form.donatedQuantity || 0),
      repurposedQuantity: Number(form.repurposedQuantity || 0),
      mealSlot: form.mealSlot,
      unit: form.unit,
    }

    setSaving(true)
    try {
      if (editingId) {
        await updateDailyRecord(token, editingId, payload)
        setNotice('Daily record updated.')
      } else {
        await createDailyRecord(token, payload)
        setNotice('Daily record added.')
      }
      setForm(emptyForm())
      setEditingId(null)
      setErrors({})
      await refresh()
    } catch (requestError) {
      setError(requestError.message)
      setErrors(requestError.fields || {})
    } finally {
      setSaving(false)
    }
  }

  function editRecord(record) {
    setEditingId(record.id)
    setForm({
      mealName: record.mealName,
      date: record.date,
      preparedQuantity: String(record.preparedQuantity),
      consumedQuantity: String(record.consumedQuantity),
      wastedQuantity: String(record.wastedQuantity),
      donatedQuantity: record.donatedQuantity ? String(record.donatedQuantity) : '',
      repurposedQuantity: record.repurposedQuantity ? String(record.repurposedQuantity) : '',
      mealSlot: record.mealSlot || '',
      unit: record.unit,
    })
    setErrors({})
    setNotice('')
    setError('')
    document.getElementById('daily-record-form-title')?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    })
  }

  function cancelEdit() {
    setEditingId(null)
    setForm(emptyForm())
    setErrors({})
  }

  async function removeRecord(record) {
    if (!window.confirm(`Delete the ${record.mealName} record for ${formatDate(record.date)}?`)) return
    setDeletingId(record.id)
    setError('')
    setNotice('')
    try {
      await deleteDailyRecord(token, record.id)
      setNotice('Daily record deleted.')
      await refresh()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <main className="records-page">
      <div className="records-content">
        <section className="records-intro">
          <div>
            <p className="records-eyebrow">Daily preparation</p>
            <h1>Food Records</h1>
            <p>Record what was prepared, eaten and left over.</p>
          </div>
        </section>
        {error && <p className="records-alert records-alert-error" role="alert">{error}</p>}
        {notice && <p className="records-alert records-alert-success" role="status">{notice}</p>}
        <div className="records-layout">
          <section className="records-panel records-form-panel">
            <div className="records-panel-heading">
              <div>
                <p className="records-eyebrow">{editingId ? 'Update record' : 'Add a record'}</p>
                <h2 id="daily-record-form-title">{editingId ? 'Edit daily record' : 'New daily record'}</h2>
              </div>
              {editingId && <button className="records-text-button" onClick={cancelEdit} type="button">Cancel</button>}
            </div>
            <form className="records-form" onSubmit={submitForm} noValidate>
              <RecordField label="Food or meal" name="mealName" error={errors.mealName}>
                <input id="record-mealName" name="mealName" value={form.mealName} onChange={updateField} placeholder="e.g. Vegetable curry" />
              </RecordField>
              <div className="records-form-row">
                <RecordField label="Date" name="date" error={errors.date}>
                  <input id="record-date" name="date" type="date" value={form.date} onChange={updateField} />
                </RecordField>
                <RecordField label="Meal slot" name="mealSlot" error={errors.mealSlot}>
                  <select id="record-mealSlot" name="mealSlot" value={form.mealSlot} onChange={updateField}>
                    <option value="">Not specified</option>
                    <option value="breakfast">Breakfast</option>
                    <option value="lunch">Lunch</option>
                    <option value="dinner">Dinner</option>
                  </select>
                </RecordField>
              </div>
              <div className="records-form-row">
                <RecordField label="Prepared" name="preparedQuantity" error={errors.preparedQuantity}>
                  <input id="record-preparedQuantity" name="preparedQuantity" type="number" min="0" step="any" value={form.preparedQuantity} onChange={updateField} />
                </RecordField>
                <RecordField label="Consumed" name="consumedQuantity" error={errors.consumedQuantity}>
                  <input id="record-consumedQuantity" name="consumedQuantity" type="number" min="0" step="any" value={form.consumedQuantity} onChange={updateField} />
                </RecordField>
              </div>
              <div className="records-form-row">
                <RecordField label="Discarded (wasted)" name="wastedQuantity" error={errors.wastedQuantity}>
                  <input id="record-wastedQuantity" name="wastedQuantity" type="number" min="0" step="any" value={form.wastedQuantity} onChange={updateField} />
                </RecordField>
                <RecordField label="Unit" name="unit">
                  <select id="record-unit" name="unit" value={form.unit} onChange={updateField}>
                    {UNITS.map((unit) => <option key={unit}>{unit}</option>)}
                  </select>
                </RecordField>
              </div>
              <div className="records-form-row">
                <RecordField label="Donated" name="donatedQuantity" error={errors.donatedQuantity}>
                  <input id="record-donatedQuantity" name="donatedQuantity" type="number" min="0" step="any" placeholder="0" value={form.donatedQuantity} onChange={updateField} />
                </RecordField>
                <RecordField label="Repurposed" name="repurposedQuantity" error={errors.repurposedQuantity}>
                  <input id="record-repurposedQuantity" name="repurposedQuantity" type="number" min="0" step="any" placeholder="0" value={form.repurposedQuantity} onChange={updateField} />
                </RecordField>
              </div>
              <p className="records-hint">Donated and repurposed food is diverted, not wasted. Only discarded food counts as waste.</p>
              <button className="records-button" disabled={saving} type="submit">
                {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add record'}
              </button>
            </form>
          </section>
          <section className="records-panel records-history-panel">
            <div className="records-panel-heading">
              <div>
                <p className="records-eyebrow">History</p>
                <h2>Daily records <span className="records-count">{records.length}</span></h2>
              </div>
            </div>
            {loading ? (
              <div className="records-empty"><span className="records-spinner" aria-hidden="true" /><p>Loading records…</p></div>
            ) : records.length === 0 ? (
              <div className="records-empty">
                <h3>No daily records yet</h3>
                <p>Add a preparation to begin your consumption history.</p>
              </div>
            ) : (
              <div className="records-table-wrap">
                <table className="records-table">
                  <thead>
                    <tr>
                      <th>Meal</th>
                      <th>Date</th>
                      <th>Prepared</th>
                      <th>Consumed</th>
                      <th>Discarded</th>
                      <th>Diverted</th>
                      <th>Leftover</th>
                      <th><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((record) => (
                      <tr key={record.id}>
                        <td data-label="Meal"><strong>{record.mealName}</strong>{record.mealSlot && <small className="records-slot"> {record.mealSlot}</small>}</td>
                        <td data-label="Date">{formatDate(record.date)}</td>
                        <td data-label="Prepared">{formatAmount(record.preparedQuantity, record.unit)}</td>
                        <td data-label="Consumed">{formatAmount(record.consumedQuantity, record.unit)}</td>
                        <td data-label="Discarded">{formatAmount(record.wastedQuantity, record.unit)}</td>
                        <td data-label="Diverted" title={`Donated ${record.donatedQuantity}, repurposed ${record.repurposedQuantity}`}>{formatAmount(record.donatedQuantity + record.repurposedQuantity, record.unit)}</td>
                        <td data-label="Leftover"><span className="leftover-value">{formatAmount(record.leftoverQuantity, record.unit)}</span></td>
                        <td className="records-actions">
                          <button type="button" onClick={() => editRecord(record)}>Edit</button>
                          <button className="records-delete" type="button" disabled={deletingId === record.id} onClick={() => removeRecord(record)}>
                            {deletingId === record.id ? '…' : 'Delete'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
      <label htmlFor={`record-${name}`}>{label}</label>
      {children}
      {error && <span className="record-field-error">{error}</span>}
    </div>
  )
}
