// Shared display formatting so every page shows dates and units the same way.
export function formatDate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(y, m - 1, d))
}
export function formatToday() {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date())
}
export function formatNumber(value) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value)
}
const SINGULAR = { meals: 'meal', pieces: 'piece', litre: 'litre' }
/** "1 meal", "2 meals", "1.5 kg": singular only when the amount is exactly 1. */
export function formatAmount(value, unit) {
  return `${formatNumber(value)} ${Number(value) === 1 ? SINGULAR[unit] ?? unit : unit}`
}
