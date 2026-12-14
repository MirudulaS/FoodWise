import { getExpiryStatus } from '../inventory/inventoryController.js'
import { costPerPortion } from '../recipes/recipeService.js'

const DAY = 24 * 60 * 60 * 1000
const r2 = (n) => Math.round(n * 100) / 100
const num = (v) => Number(v) || 0

/** Cost per portion by meal name, from recipes priced with current inventory batch costs. */
export function mealCosts(recipes, items, now = new Date()) {
  const map = new Map()
  for (const recipe of recipes) {
    const { perPortion } = costPerPortion(recipe, items, now)
    if (perPortion > 0) map.set(recipe.name.trim().toLowerCase(), perPortion)
  }
  return map
}

/** Actual = recorded quantities x recorded prices. Estimated = values that assume diverted food would otherwise be wasted. */
export function buildLedger({ records, items, recipes, now = new Date(), windowDays = 30 }) {
  const costs = mealCosts(recipes, items, now)
  const since = now.getTime() - (windowDays - 1) * DAY - DAY / 2
  let discarded = 0, donated = 0, repurposed = 0, unpriced = 0
  const meals = new Map()
  for (const r of records.filter((x) => new Date(x.date).getTime() >= since)) {
    const price = r.unit === 'meals' ? costs.get(r.mealName.trim().toLowerCase()) : undefined
    const d = num(r.wastedQuantity), dn = num(r.donatedQuantity), rp = num(r.repurposedQuantity)
    if (!price) { unpriced += d + dn + rp; continue }
    discarded += d * price; donated += dn * price; repurposed += rp * price
    const m = meals.get(r.mealName) ?? { mealName: r.mealName, costPerPortion: price, discardedQuantity: 0, discardedCost: 0 }
    m.discardedQuantity += d; m.discardedCost += d * price
    meals.set(r.mealName, m)
  }
  let expiredLoss = 0, stockValue = 0
  for (const item of items) {
    const value = item.quantity * (item.unitCost || 0)
    if (getExpiryStatus(item.expiryDate, now) === 'expired') expiredLoss += value
    else stockValue += value
  }
  return {
    windowDays,
    actual: { discardedFoodCost: r2(discarded), expiredStockLoss: r2(expiredLoss), inventoryValue: r2(stockValue) },
    estimated: { donatedValue: r2(donated), repurposedValue: r2(repurposed), divertedValue: r2(donated + repurposed), potentialSaving: r2(discarded) },
    unpricedQuantity: r2(unpriced),
    byMeal: [...meals.values()].filter((m) => m.discardedCost > 0).sort((a, b) => b.discardedCost - a.discardedCost).slice(0, 6)
      .map((m) => ({ ...m, discardedQuantity: r2(m.discardedQuantity), discardedCost: r2(m.discardedCost) })),
    assumptions: [
      'Actual figures use recorded quantities and the unit costs you entered on inventory batches.',
      'Meal cost per portion comes from a saved recipe with the same name as the meal. Meals without a priced recipe are not valued.',
      'Donated and repurposed values are estimates: they assume that food would otherwise have been discarded.',
      'Potential saving is the cost of discarded food, an upper bound on what better preparation planning could avoid.',
    ],
  }
}
