import { getExpiryStatus } from '../inventory/inventoryController.js'

const r3 = (n) => Math.round(n * 1000) / 1000
const key = (name, unit) => `${String(name).trim().toLowerCase()}|${unit}`

/** Thresholds whose usable (non-expired) stock is below the minimum, most severe first. */
export function lowStockAlerts({ items, thresholds, now = new Date() }) {
  const totals = new Map()
  for (const item of items) {
    if (getExpiryStatus(item.expiryDate, now) === 'expired') continue
    totals.set(key(item.name, item.unit), (totals.get(key(item.name, item.unit)) || 0) + item.quantity)
  }
  return thresholds
    .map((t) => ({ name: t.name, unit: t.unit, minimum: t.minimum, available: r3(totals.get(key(t.name, t.unit)) || 0) }))
    .filter((t) => t.available < t.minimum)
    .map((t) => ({ ...t, shortfall: r3(t.minimum - t.available) }))
    .sort((a, b) => b.shortfall / b.minimum - a.shortfall / a.minimum)
}
