import { getExpiryStatus } from '../inventory/inventoryController.js'

const DAY = 24 * 60 * 60 * 1000
const day = (d) => new Date(d).toISOString().slice(0, 10)
const sum = (rows, key) => rows.reduce((t, r) => t + Number(r[key]), 0)
const round = (n) => Math.round(n * 100) / 100

/** Pure function: turns raw records + inventory into dashboard figures and rule-based advice. */
export function buildOverview({ records, items, now = new Date(), windowDays = 30 }) {
  const since = now.getTime() - (windowDays - 1) * DAY
  const recent = records.filter((r) => new Date(r.date).getTime() >= since - DAY / 2)

  // Units are never mixed: every total is reported per unit.
  const byUnit = [...new Set(recent.map((r) => r.unit))].map((unit) => {
    const rows = recent.filter((r) => r.unit === unit)
    const prepared = sum(rows, 'preparedQuantity')
    const wasted = sum(rows, 'wastedQuantity')
    return {
      unit,
      records: rows.length,
      prepared: round(prepared),
      consumed: round(sum(rows, 'consumedQuantity')),
      wasted: round(wasted),
      wasteRate: prepared ? round((wasted / prepared) * 100) : 0,
    }
  }).sort((a, b) => b.records - a.records)

  const primaryUnit = byUnit[0]?.unit ?? null
  const trend = Array.from({ length: 7 }, (_, i) => {
    const date = day(now.getTime() - (6 - i) * DAY)
    const rows = recent.filter((r) => r.unit === primaryUnit && day(r.date) === date)
    return { date, consumed: round(sum(rows, 'consumedQuantity')), wasted: round(sum(rows, 'wastedQuantity')) }
  })

  const mealStats = new Map()
  for (const r of recent) {
    const key = `${r.mealKey ?? r.mealName.toLowerCase()}|${r.unit}`
    const s = mealStats.get(key) ?? { mealName: r.mealName, unit: r.unit, prepared: 0, consumed: 0, wasted: 0, count: 0 }
    s.prepared += r.preparedQuantity; s.consumed += r.consumedQuantity; s.wasted += r.wastedQuantity; s.count += 1
    mealStats.set(key, s)
  }
  const meals = [...mealStats.values()]
  const topWasted = meals.filter((m) => m.wasted > 0).sort((a, b) => b.wasted - a.wasted).slice(0, 5)
    .map((m) => ({ ...m, prepared: round(m.prepared), consumed: round(m.consumed), wasted: round(m.wasted), wasteRate: round((m.wasted / m.prepared) * 100) }))

  const inventory = { total: items.length, expired: 0, expiring: 0, fresh: 0 }
  const attention = []
  for (const item of items) {
    const status = getExpiryStatus(item.expiryDate, now)
    inventory[status] += 1
    if (status !== 'fresh') attention.push({ name: item.name, quantity: item.quantity, unit: item.unit, expiryDate: day(item.expiryDate), status })
  }
  attention.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))

  return {
    windowDays, primaryUnit, byUnit, trend, topWasted, inventory,
    attention: attention.slice(0, 6),
    recommendations: buildRecommendations({ attention, meals, records, now }),
  }
}

/** Rule-based advice (no ML). Expiry is flagged, never judged as safe/unsafe. */
export function buildRecommendations({ attention, meals, records }) {
  const out = []
  const expired = attention.filter((a) => a.status === 'expired')
  const soon = attention.filter((a) => a.status === 'expiring')
  if (soon.length) out.push({ type: 'expiry', severity: 'attention', title: `${soon.length} ingredient${soon.length > 1 ? 's' : ''} expiring within 3 days`, detail: `Prioritise reviewing ${soon.slice(0, 3).map((a) => a.name).join(', ')} for upcoming preparation.` })
  if (expired.length) out.push({ type: 'expiry', severity: 'attention', title: `${expired.length} ingredient${expired.length > 1 ? 's' : ''} past the expiry date`, detail: `Flagged for attention: ${expired.slice(0, 3).map((a) => a.name).join(', ')}. FoodWise does not judge food safety from dates alone.` })

  for (const m of meals.filter((m) => m.count >= 3 && m.prepared > 0 && m.wasted / m.prepared >= 0.15).sort((a, b) => b.wasted / b.prepared - a.wasted / a.prepared).slice(0, 2)) {
    const avg = round(m.consumed / m.count)
    out.push({ type: 'surplus', severity: 'attention', title: `${m.mealName}: ${round((m.wasted / m.prepared) * 100)}% of preparation was wasted`, detail: `Average consumption is about ${avg} ${m.unit}. Consider preparing closer to that amount.` })
  }

  for (const m of meals.filter((m) => m.count >= 6)) {
    const rows = records.filter((r) => r.mealName.toLowerCase() === m.mealName.toLowerCase() && r.unit === m.unit)
      .sort((a, b) => new Date(b.date) - new Date(a.date))
    if (rows.length < 6) continue
    const latest = sum(rows.slice(0, 3), 'consumedQuantity') / 3
    const before = sum(rows.slice(3, 6), 'consumedQuantity') / 3
    if (before > 0 && latest / before >= 1.1) out.push({ type: 'trend', severity: 'info', title: `${m.mealName}: demand is rising`, detail: `Recent consumption is ${round((latest / before - 1) * 100)}% above the previous period. Consider adjusting future preparation.` })
  }

  if (!out.length) out.push({ type: 'ok', severity: 'info', title: 'Nothing needs attention right now', detail: 'No expiry risks or high-waste meals were detected in the last 30 days.' })
  return out
}
