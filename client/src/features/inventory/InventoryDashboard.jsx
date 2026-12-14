import { useCallback, useEffect, useState } from 'react'
import {
  createInventoryItem,
  deleteInventoryItem,
  getInventory,
  updateInventoryItem,
} from './inventoryApi'
import { formatAmount, formatDate, formatToday } from '../../lib/format'
import Icon from '../../components/Icon'
import './inventory.css'

const CATEGORIES = [
  'Produce',
  'Dairy',
  'Meat & seafood',
  'Grains & bakery',
  'Pantry',
  'Frozen',
  'Other',
]
const UNITS = ['kg', 'g', 'litre', 'ml', 'pieces']

function todayString() {
  const now = new Date()
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
  return localDate.toISOString().slice(0, 10)
}

function emptyForm() {
  return {
    name: '',
    category: CATEGORIES[0],
    quantity: '',
    unit: 'pieces',
    unitCost: '',
    purchaseDate: todayString(),
    expiryDate: todayString(),
  }
}

function formatQuantity(value) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value)
}

function statusLabel(status) {
  if (status === 'expired') return 'Expired'
  if (status === 'expiring') return 'Expiring soon'
  return 'Healthy'
}

export default function InventoryDashboard({ token, onSignOut, user, embedded = false }) {
  const [items, setItems] = useState([])
  const [summary, setSummary] = useState({
    totalItems: 0,
    quantities: [],
    expiredCount: 0,
    expiringCount: 0,
  })
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [notice, setNotice] = useState('')

  const refreshInventory = useCallback(async () => {
    const result = await getInventory(token)
    setItems(result.items)
    setSummary(result.summary)
  }, [token])

  useEffect(() => {
    let active = true
    setLoading(true)
    getInventory(token)
      .then((result) => {
        if (!active) return
        setItems(result.items)
        setSummary(result.summary)
        setError('')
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
    setFieldErrors((current) => ({ ...current, [name]: '' }))
    setError('')
  }

  function validateForm() {
    const errors = {}
    const quantity = Number(form.quantity)
    if (!form.name.trim()) errors.name = 'Enter a food name.'
    if (!Number.isFinite(quantity) || quantity <= 0) {
      errors.quantity = 'Quantity must be greater than zero.'
    }
    if (!form.purchaseDate) errors.purchaseDate = 'Choose a purchase date.'
    if (!form.expiryDate) errors.expiryDate = 'Choose an expiry date.'
    if (
      form.purchaseDate &&
      form.expiryDate &&
      form.expiryDate < form.purchaseDate
    ) {
      errors.expiryDate = 'Expiry must be on or after the purchase date.'
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  async function submitForm(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!validateForm()) return

    const { unitCost, ...rest } = form
    const payload = { ...rest, name: form.name.trim(), quantity: Number(form.quantity) }
    if (unitCost !== '') payload.unitCost = Number(unitCost)
    setSaving(true)
    try {
      if (editingId) {
        await updateInventoryItem(token, editingId, payload)
        setNotice('Inventory item updated.')
      } else {
        await createInventoryItem(token, payload)
        setNotice('Item added to your inventory.')
      }
      setForm(emptyForm())
      setEditingId(null)
      setFieldErrors({})
      await refreshInventory()
    } catch (requestError) {
      setError(requestError.message)
      setFieldErrors(requestError.fields || {})
    } finally {
      setSaving(false)
    }
  }

  function editItem(item) {
    setEditingId(item.id)
    setForm({
      name: item.name,
      category: item.category,
      quantity: String(item.quantity),
      unit: item.unit,
      unitCost: item.unitCost == null ? '' : String(item.unitCost),
      purchaseDate: item.purchaseDate,
      expiryDate: item.expiryDate,
    })
    setFieldErrors({})
    setNotice('')
    setError('')
    document.getElementById('inventory-form-title')?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    })
  }

  function cancelEdit() {
    setEditingId(null)
    setForm(emptyForm())
    setFieldErrors({})
    setError('')
  }

  async function removeItem(item) {
    if (!window.confirm(`Delete ${item.name} from your inventory?`)) return

    setDeletingId(item.id)
    setError('')
    setNotice('')
    try {
      await deleteInventoryItem(token, item.id)
      setNotice(`${item.name} was removed from your inventory.`)
      await refreshInventory()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <main className="inventory-page">
      {!embedded && (
        <header className="inventory-header">
          <a className="inventory-brand" href="/" aria-label="FoodWise home">
            <span className="inventory-brand-icon" aria-hidden="true">F</span>
            <span>FoodWise</span>
          </a>
          <div className="inventory-account">
            <span className="inventory-user-name">{user?.name}</span>
            <button className="inventory-signout" onClick={onSignOut} type="button">
              Sign out
            </button>
          </div>
        </header>
      )}

      <div className="inventory-content">
        <section className="inventory-intro">
          <div>
            <p className="inventory-eyebrow">Your kitchen, in good order</p>
            <h1>Inventory</h1>
            <p className="inventory-subtitle">
              Keep track of what you have and what to use next.
            </p>
          </div>
          <span className="inventory-date">
            {formatToday()}
          </span>
        </section>

        {error && <p className="inventory-alert inventory-alert-error" role="alert">{error}</p>}
        {notice && <p className="inventory-alert inventory-alert-success" role="status">{notice}</p>}

        <section className="inventory-summary" aria-label="Inventory summary">
          <SummaryCard label="Total items" value={summary.totalItems} detail="in your inventory" />
          <SummaryCard
            label="Available quantity"
            value={summary.quantities.length ? summary.quantities.map(({ unit, quantity }) => `${formatQuantity(quantity)} ${unit}`).join(' · ') : '—'}
            detail="kept separate by unit"
          />
          <SummaryCard
            label="Expired"
            value={summary.expiredCount}
            detail="need to be checked"
            tone={summary.expiredCount ? 'danger' : ''}
          />
          <SummaryCard
            label="Expiring soon"
            value={summary.expiringCount}
            detail="within the next 3 days"
            tone={summary.expiringCount ? 'warning' : ''}
          />
        </section>

        <div className="inventory-layout">
          <section className="inventory-panel inventory-form-panel">
            <div className="inventory-panel-heading">
              <div>
                <p className="inventory-eyebrow">{editingId ? 'Update your stock' : 'Add to your stock'}</p>
                <h2 id="inventory-form-title">{editingId ? 'Edit item' : 'New item'}</h2>
              </div>
              {editingId && (
                <button className="inventory-text-button" onClick={cancelEdit} type="button">
                  Cancel
                </button>
              )}
            </div>

            <form className="inventory-form" onSubmit={submitForm} noValidate>
              <InventoryField error={fieldErrors.name} label="Food item" name="name">
                <input
                  autoComplete="off"
                  id="inventory-name"
                  maxLength="100"
                  name="name"
                  onChange={updateField}
                  placeholder="e.g. Baby spinach"
                  value={form.name}
                />
              </InventoryField>
              <InventoryField label="Category" name="category">
                <select id="inventory-category" name="category" onChange={updateField} value={form.category}>
                  {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                </select>
              </InventoryField>
              <div className="inventory-form-row">
                <InventoryField error={fieldErrors.quantity} label="Quantity" name="quantity">
                  <input
                    id="inventory-quantity"
                    inputMode="decimal"
                    min="0"
                    name="quantity"
                    onChange={updateField}
                    placeholder="0"
                    step="any"
                    type="number"
                    value={form.quantity}
                  />
                </InventoryField>
                <InventoryField label="Unit" name="unit">
                  <select id="inventory-unit" name="unit" onChange={updateField} value={form.unit}>
                    {UNITS.map((unit) => <option key={unit}>{unit}</option>)}
                  </select>
                </InventoryField>
              </div>
              <InventoryField error={fieldErrors.unitCost} label="Cost per unit (₹, optional)" name="unitCost">
                <input id="inventory-unitCost" min="0" name="unitCost" onChange={updateField} placeholder="e.g. 50" step="any" type="number" value={form.unitCost} />
              </InventoryField>
              <div className="inventory-form-row">
                <InventoryField error={fieldErrors.purchaseDate} label="Purchase date" name="purchaseDate">
                  <input
                    id="inventory-purchaseDate"
                    max={form.expiryDate}
                    name="purchaseDate"
                    onChange={updateField}
                    type="date"
                    value={form.purchaseDate}
                  />
                </InventoryField>
                <InventoryField error={fieldErrors.expiryDate} label="Expiry date" name="expiryDate">
                  <input
                    id="inventory-expiryDate"
                    min={form.purchaseDate}
                    name="expiryDate"
                    onChange={updateField}
                    type="date"
                    value={form.expiryDate}
                  />
                </InventoryField>
              </div>
              <button className="inventory-button inventory-button-primary" disabled={saving} type="submit">
                {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add item'}
              </button>
            </form>
          </section>

          <section className="inventory-panel inventory-list-panel">
            <div className="inventory-panel-heading inventory-list-heading">
              <div>
                <p className="inventory-eyebrow">Your food</p>
                <h2>Inventory list <span className="inventory-count">{summary.totalItems}</span></h2>
              </div>
            </div>
            {loading ? (
              <div className="inventory-empty" aria-live="polite">
                <span className="inventory-spinner" aria-hidden="true" />
                <p>Loading your inventory…</p>
              </div>
            ) : items.length === 0 ? (
              <div className="inventory-empty">
                <span className="inventory-empty-icon" aria-hidden="true">＋</span>
                <h3>Your inventory starts here</h3>
                <p>Add the food you have on hand to keep an eye on expiry dates.</p>
              </div>
            ) : (
              <div className="inventory-table-wrap">
                <table className="inventory-table">
                  <thead>
                    <tr>
                      <th scope="col">Item</th>
                      <th scope="col">Quantity</th>
                      <th scope="col">Purchased</th>
                      <th scope="col">Expires</th>
                      <th scope="col">Status</th>
                      <th scope="col"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.id}>
                        <td data-label="Item">
                          <span className="inventory-item-name">{item.name}</span>
                          <span className="inventory-item-category">{item.category}</span>
                        </td>
                        <td data-label="Quantity">{formatAmount(item.quantity, item.unit)}</td>
                        <td data-label="Purchased">{formatDate(item.purchaseDate)}</td>
                        <td data-label="Expires">{formatDate(item.expiryDate)}</td>
                        <td data-label="Status">
                          <span className={`expiry-badge expiry-${item.status}`}>
                            <span aria-hidden="true" className="expiry-dot" />
                            {statusLabel(item.status)}
                          </span>
                        </td>
                        <td className="inventory-actions-cell" data-label="Actions">
                          <button
                            aria-label={`Edit ${item.name}`}
                            className="inventory-action"
                            onClick={() => editItem(item)}
                            type="button"
                          >
                            Edit
                          </button>
                          <button
                            aria-label={`Delete ${item.name}`}
                            className="inventory-action inventory-action-delete"
                            disabled={deletingId === item.id}
                            onClick={() => removeItem(item)}
                            type="button"
                          >
                            {deletingId === item.id ? '…' : 'Delete'}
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
        <p className="inventory-expiry-note">
          Expiring soon includes food with an expiry date today through the next 3 days.
        </p>
      </div>
    </main>
  )
}

function SummaryCard({ detail, label, tone = '', value }) {
  const icons = {
    'Total items': 'box',
    'Available quantity': 'layers',
    'Expired': 'alert',
    'Expiring soon': 'clock',
  }
  const iconTone = tone || (label === 'Available quantity' ? 'neutral' : 'primary')

  return (
    <article className={`summary-card ${tone ? `summary-${tone}` : ''}`}>
      <span className={`summary-card-icon summary-icon-${iconTone}`} aria-hidden="true">
        <Icon name={icons[label] || 'box'} size={22} />
      </span>
      <div className="summary-card-copy">
        <p>{label}</p>
        <strong>{value}</strong>
        <span>{detail}</span>
      </div>
    </article>
  )
}

function InventoryField({ children, error, label, name }) {
  return (
    <div className="inventory-field">
      <label htmlFor={`inventory-${name}`}>{label}</label>
      {children}
      {error && <span className="inventory-field-error">{error}</span>}
    </div>
  )
}
