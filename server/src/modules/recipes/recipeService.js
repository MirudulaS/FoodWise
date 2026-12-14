import { getExpiryStatus } from '../inventory/inventoryController.js'

const DAY = 24 * 60 * 60 * 1000
const norm = (s) => String(s).trim().toLowerCase()
const r3 = (n) => Math.round(n * 1000) / 1000
const utcDay = (d) => { const v = new Date(d); return Date.UTC(v.getUTCFullYear(), v.getUTCMonth(), v.getUTCDate()) }
const sameStock = (item, name, unit) => norm(item.name) === norm(name) && item.unit === unit

/** Stock that can still be used: never expired. */
export function usableStock(items, now = new Date()) {
  return items.filter((i) => getExpiryStatus(i.expiryDate, now) !== 'expired')
}

export function requirementsFor(recipe, portions) {
  return recipe.ingredients.map((i) => ({ name: i.name, unit: i.unit, required: r3(i.quantityPerPortion * portions) }))
}

/** Required vs available per ingredient (expired stock is not counted). */
export function checkAvailability(recipe, portions, items, now = new Date()) {
  const stock = usableStock(items, now)
  const rows = requirementsFor(recipe, portions).map((req) => {
    const available = r3(stock.filter((i) => sameStock(i, req.name, req.unit)).reduce((t, i) => t + i.quantity, 0))
    const shortage = r3(Math.max(0, req.required - available))
    return { ...req, available, shortage, ok: shortage === 0 }
  })
  return { rows, ok: rows.every((r) => r.ok) }
}

/** Estimated cost from the quantity-weighted average unit cost of usable batches. */
export function costPerPortion(recipe, items, now = new Date()) {
  const stock = usableStock(items, now)
  let total = 0
  let complete = true
  for (const ing of recipe.ingredients) {
    const priced = stock.filter((i) => sameStock(i, ing.name, ing.unit) && i.unitCost > 0)
    const qty = priced.reduce((t, i) => t + i.quantity, 0)
    if (!qty) { complete = false; continue }
    total += ing.quantityPerPortion * (priced.reduce((t, i) => t + i.quantity * i.unitCost, 0) / qty)
  }
  return { perPortion: Math.round(total * 100) / 100, complete }
}

/** FEFO: take from the batch that expires first. Pure; returns the plan, applies nothing. */
export function planFefoDeduction(items, { name, unit, quantity }, now = new Date()) {
  const batches = usableStock(items, now).filter((i) => sameStock(i, name, unit))
    .sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate))
  let left = quantity
  const takes = []
  for (const batch of batches) {
    if (left <= 1e-9) break
    const take = Math.min(batch.quantity, left)
    takes.push({ id: String(batch._id), take: r3(take), remaining: r3(batch.quantity - take) })
    left -= take
  }
  return { takes, shortage: r3(Math.max(0, left)) }
}

/** Rule-based ranking: urgency (closer expiry = higher weight) x share of at-risk stock the recipe can use. */
export function recommendRecipes({ recipes, items, now = new Date() }) {
  const atRisk = items.filter((i) => getExpiryStatus(i.expiryDate, now) === 'expiring')
    .map((i) => ({ ...i, daysLeft: Math.round((utcDay(i.expiryDate) - utcDay(now)) / DAY) }))
  const out = []
  for (const recipe of recipes) {
    const need = requirementsFor(recipe, recipe.defaultPortions)
    const helps = []
    let score = 0
    for (const req of need) {
      const batches = atRisk.filter((i) => sameStock(i, req.name, req.unit))
      const qty = batches.reduce((t, i) => t + i.quantity, 0)
      if (!qty) continue
      const daysLeft = Math.min(...batches.map((b) => b.daysLeft))
      const used = Math.min(qty, req.required)
      score += (4 - daysLeft) * (used / qty)
      helps.push({ name: req.name, unit: req.unit, daysLeft, atRiskQuantity: r3(qty), usedQuantity: r3(used) })
    }
    if (!helps.length) continue
    const check = checkAvailability(recipe, recipe.defaultPortions, items, now)
    const first = [...helps].sort((a, b) => a.daysLeft - b.daysLeft)[0]
    out.push({
      recipeId: String(recipe._id), recipeName: recipe.name, portions: recipe.defaultPortions,
      score: Math.round(score * 100) / 100, helps, canPrepare: check.ok,
      shortages: check.rows.filter((r) => !r.ok),
      reason: `${first.name} expires ${first.daysLeft === 0 ? 'today' : `in ${first.daysLeft} day${first.daysLeft > 1 ? 's' : ''}`} (${first.atRiskQuantity} ${first.unit} at risk). ${recipe.name} can use ${first.usedQuantity} ${first.unit} of it at ${recipe.defaultPortions} portions.`,
    })
  }
  return out.sort((a, b) => b.score - a.score || Number(b.canPrepare) - Number(a.canPrepare))
}
