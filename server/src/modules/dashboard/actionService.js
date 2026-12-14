import { buildOverview } from './dashboardService.js'
import { recommendRecipes } from '../recipes/recipeService.js'
import { lowStockAlerts } from '../stock/stockService.js'

const DAY = 24 * 60 * 60 * 1000
const r1 = (n) => Math.round(n * 10) / 10
const NAV = { expiry: ['Review inventory', 'inventory'], surplus: ['Adjust preparation', 'estimation'], trend: ['Check demand estimate', 'estimation'] }

/** Every item says what to do, why it is shown, and where to act. Rule-based, no ML. */
export function buildActions({ records, items, recipes, thresholds = [], now = new Date() }) {
  const out = []
  const push = (type, severity, title, reason, label, view) => out.push({ id: `${type}-${out.length}`, type, severity, title, reason, action: { label, view } })

  const highWaste = []
  for (const r of buildOverview({ records, items, now }).recommendations) {
    if (r.type === 'ok') continue
    if (r.type === 'surplus') highWaste.push(r.title.split(':')[0])
    push(r.type, r.severity, r.title, r.detail, ...NAV[r.type])
  }

  for (const r of recommendRecipes({ recipes, items, now }).slice(0, 3)) {
    const short = r.shortages.map((s) => `${s.name} (short by ${s.shortage} ${s.unit})`).join(', ')
    push('recipe', r.canPrepare ? 'info' : 'attention',
      r.canPrepare ? `Cook ${r.recipeName} to use expiring stock` : `${r.recipeName} could use expiring stock, but ingredients are short`,
      `${r.reason} ${short ? `Short: ${short}.` : 'All other ingredients are in stock.'}`, 'Plan recipe', 'recipes')
  }

  for (const a of lowStockAlerts({ items, thresholds, now })) {
    push('low-stock', 'attention', `${a.name} is below its minimum`,
      `${a.available} ${a.unit} usable stock against a minimum of ${a.minimum} ${a.unit} (short by ${a.shortfall}).`, 'Review stock levels', 'stock')
  }

  const byMeal = new Map()
  for (const r of records) {
    if (r.unit !== 'meals' || new Date(r.date).getTime() < now.getTime() - 14 * DAY) continue
    const g = byMeal.get(r.mealName.trim()) ?? { n: 0, prepared: 0, used: 0 }
    g.n += 1; g.prepared += r.preparedQuantity
    g.used += r.consumedQuantity + (r.donatedQuantity || 0) + (r.repurposedQuantity || 0)
    byMeal.set(r.mealName.trim(), g)
  }
  for (const [meal, g] of byMeal) {
    const gap = (g.prepared - g.used) / g.n
    if (g.n < 3 || highWaste.includes(meal) || gap < 1 || gap / (g.prepared / g.n) < 0.1) continue
    push('over-preparation', 'attention', `${meal}: about ${r1(gap)} portions prepared beyond need`,
      `Over the last ${g.n} records (14 days) you prepared ${r1(g.prepared / g.n)} on average, but only ${r1(g.used / g.n)} was eaten or diverted. Consider preparing about ${Math.ceil(g.used / g.n)}.`,
      'Check demand estimate', 'estimation')
  }
  return out.sort((a, b) => (a.severity === 'attention' ? 0 : 1) - (b.severity === 'attention' ? 0 : 1))
}
