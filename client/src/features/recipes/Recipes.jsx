import { useCallback, useEffect, useState } from 'react'
import { formatAmount } from '../../lib/format'
import {
  checkRecipe, createRecipe, deleteRecipe, getRecipes, getRecommendations, prepareRecipe, updateRecipe,
} from './recipesApi'
import '../records/records.css'
import './recipes.css'

const UNITS = ['kg', 'g', 'litre', 'ml', 'pieces']
const blankIngredient = () => ({ name: '', quantityPerPortion: '', unit: 'kg' })
const blankForm = () => ({ name: '', defaultPortions: '', ingredients: [blankIngredient()] })
const inr = (n) => `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(n)}`

export default function Recipes({ token }) {
  const [recipes, setRecipes] = useState([])
  const [recs, setRecs] = useState([])
  const [form, setForm] = useState(blankForm)
  const [editingId, setEditingId] = useState(null)
  const [errors, setErrors] = useState({})
  const [planning, setPlanning] = useState(null) // { recipe, portions, check }
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async () => {
    const [r, c] = await Promise.all([getRecipes(token), getRecommendations(token)])
    setRecipes(r.recipes)
    setRecs(c.recommendations)
  }, [token])

  useEffect(() => { refresh().catch((e) => setError(e.message)) }, [refresh])

  const setIngredient = (i, patch) => setForm((f) => ({ ...f, ingredients: f.ingredients.map((row, j) => (j === i ? { ...row, ...patch } : row)) }))

  async function save(event) {
    event.preventDefault()
    setError(''); setNotice(''); setErrors({})
    const payload = {
      name: form.name.trim(),
      defaultPortions: Number(form.defaultPortions),
      ingredients: form.ingredients.map((i) => ({ name: i.name.trim(), quantityPerPortion: Number(i.quantityPerPortion), unit: i.unit })),
    }
    setBusy(true)
    try {
      if (editingId) await updateRecipe(token, editingId, payload)
      else await createRecipe(token, payload)
      setNotice(editingId ? 'Recipe updated.' : 'Recipe saved.')
      setForm(blankForm()); setEditingId(null)
      await refresh()
    } catch (e) { setError(e.message); setErrors(e.fields || {}) } finally { setBusy(false) }
  }

  function edit(recipe) {
    setEditingId(recipe.id)
    setForm({
      name: recipe.name, defaultPortions: String(recipe.defaultPortions),
      ingredients: recipe.ingredients.map((i) => ({ ...i, quantityPerPortion: String(i.quantityPerPortion) })),
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function remove(recipe) {
    if (!window.confirm(`Delete the recipe ${recipe.name}?`)) return
    try { await deleteRecipe(token, recipe.id); setPlanning(null); await refresh() } catch (e) { setError(e.message) }
  }

  async function runCheck(recipe, portions) {
    setError(''); setNotice('')
    try {
      const { check } = await checkRecipe(token, recipe.id, Number(portions))
      setPlanning({ recipe, portions, check })
    } catch (e) { setError(e.message) }
  }

  async function confirm() {
    setBusy(true); setError('')
    try {
      await prepareRecipe(token, planning.recipe.id, Number(planning.portions))
      setNotice(`Preparation confirmed. Stock for ${planning.recipe.name} was deducted, earliest expiry first.`)
      setPlanning(null)
      await refresh()
    } catch (e) {
      setError(e.message)
      if (e.check) setPlanning((p) => ({ ...p, check: { ...p.check, ...e.check } }))
    } finally { setBusy(false) }
  }

  return (
    <div className="rc-page">
      <header className="ov-hero">
        <p className="records-eyebrow">Use it before it spoils</p>
        <h1>Recipes</h1>
        <p>Map recipes to your inventory, check stock before cooking and put expiring ingredients to work.</p>
      </header>
      {error && <p className="records-alert records-alert-error" role="alert">{error}</p>}
      {notice && <p className="records-alert records-alert-success" role="status">{notice}</p>}

      <section className="ov-card" aria-label="Expiry-priority suggestions">
        <h2>Suggested to use expiring stock</h2>
        {recs.length === 0 ? <p className="ov-muted">No saved recipe uses ingredients that expire within 3 days.</p> : (
          <ul className="ov-recs">
            {recs.map((r) => (
              <li className="ov-rec ov-rec-attention" key={r.recipeId}>
                <strong>{r.recipeName} <span className={r.canPrepare ? 'rc-pill rc-ok' : 'rc-pill rc-short'}>{r.canPrepare ? 'Stock available' : 'Stock short'}</span></strong>
                <p>{r.reason}</p>
                {!r.canPrepare && <p>Short: {r.shortages.map((s) => `${s.name} ${formatAmount(s.shortage, s.unit)}`).join(', ')}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="rc-grid">
        <section className="records-panel rc-panel">
          <h2 id="recipe-form-title">{editingId ? 'Edit recipe' : 'New recipe'}</h2>
          <form className="records-form" onSubmit={save} noValidate>
            <Field label="Recipe name" error={errors.name}>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Paneer Pulao" />
            </Field>
            <Field label="Default portions" error={errors.defaultPortions}>
              <input type="number" min="1" step="any" value={form.defaultPortions} onChange={(e) => setForm({ ...form, defaultPortions: e.target.value })} placeholder="100" />
            </Field>
            <div className="rc-ings">
              <strong>Ingredients per portion</strong>
              {form.ingredients.map((row, i) => (
                <div className="rc-ing-row" key={i}>
                  <input aria-label="Ingredient name" placeholder="Rice" value={row.name} onChange={(e) => setIngredient(i, { name: e.target.value })} />
                  <input aria-label="Quantity per portion" type="number" min="0" step="any" placeholder="0.15" value={row.quantityPerPortion} onChange={(e) => setIngredient(i, { quantityPerPortion: e.target.value })} />
                  <select aria-label="Unit" value={row.unit} onChange={(e) => setIngredient(i, { unit: e.target.value })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
                  <button type="button" className="rc-x" aria-label="Remove ingredient" disabled={form.ingredients.length === 1} onClick={() => setForm({ ...form, ingredients: form.ingredients.filter((_, j) => j !== i) })}>×</button>
                </div>
              ))}
              {errors.ingredients && <span className="record-field-error">{errors.ingredients}</span>}
              <button type="button" className="ov-link" onClick={() => setForm({ ...form, ingredients: [...form.ingredients, blankIngredient()] })}>+ Add ingredient</button>
              <small className="ov-muted">Names and units must match your inventory items to be linked.</small>
            </div>
            <button className="records-button" disabled={busy} type="submit">{editingId ? 'Save changes' : 'Save recipe'}</button>
            {editingId && <button type="button" className="ov-link" onClick={() => { setEditingId(null); setForm(blankForm()) }}>Cancel editing</button>}
          </form>
        </section>

        <section className="records-panel rc-panel">
          <h2>Your recipes <span className="records-count">{recipes.length}</span></h2>
          {recipes.length === 0 ? <p className="ov-muted">Save your first recipe to start linking it with inventory.</p> : (
            <ul className="rc-list">
              {recipes.map((r) => (
                <li key={r.id}>
                  <div><strong>{r.name}</strong><small>{r.defaultPortions} portions · {r.ingredients.length} ingredients</small></div>
                  <div className="records-actions">
                    <button type="button" onClick={() => runCheck(r, r.defaultPortions)}>Plan</button>
                    <button type="button" onClick={() => edit(r)}>Edit</button>
                    <button type="button" className="records-delete" onClick={() => remove(r)}>Delete</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {planning && (
        <section className="records-panel rc-panel" aria-label="Pre-preparation check" aria-live="polite">
          <h2>{planning.recipe.name}: pre-preparation check</h2>
          <div className="rc-plan-bar">
            <label>Portions
              <input type="number" min="1" step="any" value={planning.portions} onChange={(e) => setPlanning({ ...planning, portions: e.target.value })} />
            </label>
            <button type="button" className="records-button" onClick={() => runCheck(planning.recipe, planning.portions)}>Re-check</button>
          </div>
          <table className="estimate-basis">
            <thead><tr><th>Ingredient</th><th>Required</th><th>Available</th><th>Result</th></tr></thead>
            <tbody>
              {planning.check.rows.map((r) => (
                <tr key={r.name + r.unit}>
                  <td>{r.name}</td><td>{formatAmount(r.required, r.unit)}</td><td>{formatAmount(r.available, r.unit)}</td>
                  <td><span className={r.ok ? 'rc-pill rc-ok' : 'rc-pill rc-short'}>{r.ok ? 'Available' : `Shortage: ${formatAmount(r.shortage, r.unit)}`}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          {planning.check.costPerPortion !== undefined && (
            <p className="ov-muted">
              Estimated cost: {inr(planning.check.costPerPortion)} per portion, {inr(planning.check.totalCost)} in total
              {planning.check.costComplete ? '.' : ' (some ingredients have no price on their inventory batches, so this is incomplete).'}
            </p>
          )}
          <button className="records-button" disabled={!planning.check.ok || busy} onClick={confirm} type="button">
            {planning.check.ok ? 'Confirm preparation and deduct stock' : 'Resolve shortages to confirm'}
          </button>
        </section>
      )}
    </div>
  )
}

function Field({ label, error, children }) {
  return (
    <div className="record-field"><label>{label}</label>{children}{error && <span className="record-field-error">{error}</span>}</div>
  )
}
