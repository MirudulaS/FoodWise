import assert from 'node:assert/strict'
import test from 'node:test'
import app from '../../app.js'
import { buildOverview } from './dashboardService.js'
import { createDashboardController } from './dashboardController.js'

const now = new Date('2026-12-13T10:00:00.000Z')
const rec = (mealName, date, prepared, consumed, wasted, unit = 'meals') => ({
  mealName, mealKey: mealName.toLowerCase(), date: new Date(`${date}T00:00:00.000Z`),
  preparedQuantity: prepared, consumedQuantity: consumed, wastedQuantity: wasted, unit,
})
const item = (name, expiryDate) => ({ name, quantity: 2, unit: 'kg', expiryDate: new Date(`${expiryDate}T00:00:00.000Z`) })

test('totals are grouped per unit and waste rate is wasted / prepared', () => {
  const o = buildOverview({
    now, items: [],
    records: [rec('Rice', '2026-12-12', 100, 80, 10), rec('Curry', '2026-12-11', 50, 40, 5), rec('Milk', '2026-12-12', 10, 8, 1, 'litre')],
  })
  const meals = o.byUnit.find((u) => u.unit === 'meals')
  assert.deepEqual([meals.prepared, meals.consumed, meals.wasted, meals.wasteRate], [150, 120, 15, 10])
  assert.equal(o.byUnit.find((u) => u.unit === 'litre').wasteRate, 10)
  assert.equal(o.primaryUnit, 'meals')
})

test('records older than the 30-day window are excluded', () => {
  const o = buildOverview({ now, items: [], records: [rec('Rice', '2026-10-01', 100, 50, 50)] })
  assert.equal(o.byUnit.length, 0)
})

test('inventory expiry counts and recommendations never claim food safety', () => {
  const o = buildOverview({ now, records: [], items: [item('Spinach', '2026-12-14'), item('Yogurt', '2026-12-01'), item('Rice', '2027-03-01')] })
  assert.deepEqual([o.inventory.expiring, o.inventory.expired, o.inventory.fresh], [1, 1, 1])
  assert.ok(o.recommendations.some((r) => r.title.includes('expiring within 3 days')))
  assert.ok(o.recommendations.some((r) => r.detail.includes('does not judge food safety')))
})

test('high-waste meals with 3+ records get a reduction suggestion', () => {
  const records = ['08', '09', '10'].map((d) => rec('Tomato rice', `2026-12-${d}`, 100, 70, 30))
  const o = buildOverview({ now, items: [], records })
  const r = o.recommendations.find((x) => x.type === 'surplus')
  assert.match(r.title, /30%/)
  assert.match(r.detail, /70 meals/)
})

test('rising demand is detected only with six records', () => {
  const days = ['01', '02', '03', '04', '05', '06']
  const rising = days.map((d, i) => rec('Pulao', `2026-12-${d}`, 100, i < 3 ? 50 : 70, 0))
  assert.ok(buildOverview({ now, items: [], records: rising }).recommendations.some((r) => r.type === 'trend'))
  assert.ok(!buildOverview({ now, items: [], records: rising.slice(0, 5) }).recommendations.some((r) => r.type === 'trend'))
})

test('empty accounts get a calm default message', () => {
  assert.equal(buildOverview({ now, items: [], records: [] }).recommendations[0].type, 'ok')
})

test('controller queries only the signed-in owner and forwards errors', async () => {
  const calls = []
  const query = (rows) => { const p = Promise.resolve(rows); p.sort = () => p; return p }
  const controller = createDashboardController({
    clock: () => now,
    InventoryModel: { find: (q) => { calls.push(q); return query([]) } },
    RecordModel: { find: (q) => { calls.push(q); return query([]) } },
  })
  const res = { status(c) { this.code = c; return this }, json(b) { this.body = b; return this } }
  await controller.overview({ userId: 'u1' }, res, assert.fail)
  assert.equal(res.code, 200)
  assert.deepEqual(calls, [{ owner: 'u1' }, { owner: 'u1' }])

  let forwarded
  const failing = createDashboardController({ InventoryModel: { find: () => Promise.reject(new Error('db')) }, RecordModel: { find: () => query([]) } })
  await failing.overview({ userId: 'u1' }, res, (e) => { forwarded = e })
  assert.equal(forwarded.message, 'db')
})

test('GET /api/dashboard/overview requires a bearer token', async () => {
  const server = app.listen(0)
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/dashboard/overview`)
    assert.equal(response.status, 401)
  } finally { server.close() }
})
