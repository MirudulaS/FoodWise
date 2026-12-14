import { mealCosts } from './ledgerService.js'

const DAY = 24 * 60 * 60 * 1000
const r2 = (n) => Math.round(n * 100) / 100
const num = (v) => Number(v) || 0
const sum = (rows, fn) => rows.reduce((t, r) => t + fn(r), 0)
const rate = (a, b) => (b ? r2((a / b) * 100) : null)
const utcDay = (d) => { const v = new Date(d); return Date.UTC(v.getUTCFullYear(), v.getUTCMonth(), v.getUTCDate()) }
const diverted = (r) => num(r.donatedQuantity) + num(r.repurposedQuantity)

function stats(rows) {
  const prepared = sum(rows, (r) => num(r.preparedQuantity))
  const discarded = sum(rows, (r) => num(r.wastedQuantity))
  const div = sum(rows, diverted)
  return { records: rows.length, prepared: r2(prepared), discarded: r2(discarded), diverted: r2(div), wasteRate: rate(discarded, prepared), diversionRate: rate(div, discarded + div) }
}

function group(rows, keyFn) {
  const map = new Map()
  for (const r of rows) {
    const k = keyFn(r)
    const g = map.get(k) ?? { label: k, prepared: 0, discarded: 0 }
    g.prepared += num(r.preparedQuantity); g.discarded += num(r.wastedQuantity)
    map.set(k, g)
  }
  return [...map.values()].map((g) => ({ ...g, prepared: r2(g.prepared), discarded: r2(g.discarded), rate: rate(g.discarded, g.prepared) }))
}

/** Chart data. Charts use records in `meals` (portions) so quantities are comparable and priceable. */
export function buildAnalytics({ records, items, recipes, movements = [], now = new Date(), weeks = 6 }) {
  const costs = mealCosts(recipes, items, now)
  const price = (r) => costs.get(r.mealName.trim().toLowerCase()) || 0
  const portions = records.filter((r) => r.unit === 'meals')
  const today = utcDay(now)
  const between = (from, to) => portions.filter((r) => { const d = utcDay(r.date); return d >= from && d < to })

  const weekly = Array.from({ length: weeks }, (_, i) => {
    const start = today + DAY - (weeks - i) * 7 * DAY
    const rows = between(start, start + 7 * DAY)
    return {
      start: new Date(start).toISOString().slice(0, 10),
      discarded: r2(sum(rows, (r) => num(r.wastedQuantity))), diverted: r2(sum(rows, diverted)),
      wasteCost: r2(sum(rows, (r) => num(r.wastedQuantity) * price(r))), divertedValue: r2(sum(rows, (r) => diverted(r) * price(r))),
    }
  })

  const current = between(today - 29 * DAY, today + DAY)
  const previous = between(today - 59 * DAY, today - 29 * DAY)
  const top = (rows) => rows.filter((g) => g.discarded > 0).sort((a, b) => b.discarded - a.discarded).slice(0, 6)

  const usage = new Map()
  for (const m of movements) {
    if (m.type !== 'usage' || new Date(m.createdAt).getTime() < now.getTime() - 30 * DAY) continue
    const k = `${m.itemName}|${m.unit}`
    const u = usage.get(k) ?? { label: m.itemName, unit: m.unit, quantity: 0 }
    u.quantity += Math.abs(m.quantity)
    usage.set(k, u)
  }

  return {
    weekly,
    mealWaste: top(group(current, (r) => r.mealName.trim())),
    slotWaste: top(group(current, (r) => r.mealSlot || 'unassigned')),
    usage: [...usage.values()].map((u) => ({ ...u, quantity: r2(u.quantity) })).sort((a, b) => b.quantity - a.quantity).slice(0, 6),
    prevention: { current: stats(current), previous: previous.length ? stats(previous) : null },
    excludedRecords: records.length - portions.length,
  }
}
