import assert from 'node:assert/strict'
import test from 'node:test'
import app from '../../app.js'
import { buildLedger } from './ledgerService.js'
import { buildAnalytics } from './analyticsService.js'
import { buildActions } from './actionService.js'
import { lowStockAlerts } from '../stock/stockService.js'
import { validateDailyFoodRecord } from '../records/dailyFoodRecordValidation.js'
import { calculateLeftover } from '../records/dailyFoodRecordService.js'
import { createInventoryController } from '../inventory/inventoryController.js'

const now = new Date('2026-12-13T10:00:00.000Z')
const at = (d) => new Date(`${d}T00:00:00.000Z`)
const item = (name, quantity, expiry, unitCost, unit = 'kg') => ({ _id: name, name, quantity, unit, unitCost, expiryDate: at(expiry) })
const pulao = { _id: 'r1', name: 'Paneer Pulao', defaultPortions: 100, ingredients: [
  { name: 'Rice', quantityPerPortion: 0.15, unit: 'kg' }, { name: 'Paneer', quantityPerPortion: 0.08, unit: 'kg' }, { name: 'Onion', quantityPerPortion: 0.03, unit: 'kg' }] }
const stock = [item('Rice', 20, '2027-06-01', 50), item('Paneer', 5, '2026-12-15', 300), item('Onion', 5, '2027-01-10', 30), item('Milk', 12, '2026-12-01', 56, 'litre')]
const rec = (mealName, date, extra = {}) => ({ mealName, date: at(date), unit: 'meals', mealSlot: 'lunch', preparedQuantity: 100, consumedQuantity: 70, wastedQuantity: 10, donatedQuantity: 8, repurposedQuantity: 5, ...extra })

test('ledger separates actual costs from estimated values', () => {
  const l = buildLedger({ now, items: stock, recipes: [pulao], records: [rec('Paneer Pulao', '2026-12-12'), rec('Mystery stew', '2026-12-12', { wastedQuantity: 4 })] })
  assert.equal(l.actual.discardedFoodCost, 324)
  assert.equal(l.actual.expiredStockLoss, 672)
  assert.equal(l.actual.inventoryValue, 2650)
  assert.equal(l.estimated.divertedValue, 421.2)
  assert.equal(l.estimated.potentialSaving, 324)
  assert.equal(l.unpricedQuantity, 4 + 8 + 5)
  assert.equal(l.byMeal[0].mealName, 'Paneer Pulao')
})

test('waste classification validates that every category fits within prepared', () => {
  const base = { mealName: 'Curry', date: '2026-12-13', preparedQuantity: 20, consumedQuantity: 10, wastedQuantity: 2, unit: 'meals' }
  const ok = validateDailyFoodRecord({ ...base, donatedQuantity: 5, repurposedQuantity: 3, mealSlot: 'dinner' })
  assert.deepEqual(ok.errors, {})
  assert.equal(calculateLeftover({ ...base, donatedQuantity: 5, repurposedQuantity: 3 }), 0)
  assert.match(validateDailyFoodRecord({ ...base, donatedQuantity: 6, repurposedQuantity: 3 }).errors.consumedQuantity, /donated/)
  assert.ok(validateDailyFoodRecord({ ...base, mealSlot: 'brunch' }).errors.mealSlot)
  assert.ok(validateDailyFoodRecord({ ...base, donatedQuantity: -1 }).errors.donatedQuantity)
  assert.equal(validateDailyFoodRecord(base).value.donatedQuantity, 0)
})

test('low-stock alerts ignore expired batches and mismatched units', () => {
  const items = [item('Rice', 20, '2027-06-01'), item('Rice', 30, '2026-12-01'), item('rice', 99, '2027-06-01', 1, 'g')]
  const alerts = lowStockAlerts({ now, items, thresholds: [{ name: 'Rice', unit: 'kg', minimum: 25 }, { name: 'Onion', unit: 'kg', minimum: 0 }] })
  assert.deepEqual(alerts, [{ name: 'Rice', unit: 'kg', minimum: 25, available: 20, shortfall: 5 }])
})

test('action centre explains every recommendation and says where to act', () => {
  const records = ['08', '09', '10'].map((d) => rec('Tomato rice', `2026-12-${d}`, { wastedQuantity: 25, donatedQuantity: 0, repurposedQuantity: 0, consumedQuantity: 60 }))
  const actions = buildActions({ now, items: stock, recipes: [pulao], records, thresholds: [{ name: 'Rice', unit: 'kg', minimum: 25 }] })
  const types = actions.map((a) => a.type)
  for (const t of ['expiry', 'recipe', 'low-stock', 'surplus']) assert.ok(types.includes(t), t)
  assert.ok(actions.every((a) => a.reason && a.action.label && a.action.view))
  const firstInfo = actions.findIndex((a) => a.severity === 'info')
  assert.ok(firstInfo === -1 || actions.slice(firstInfo).every((a) => a.severity === 'info'), 'attention items come first')
})

test('analytics buckets weeks, usage and prevention performance', () => {
  const records = [rec('Paneer Pulao', '2026-12-12'), rec('Paneer Pulao', '2026-11-05', { wastedQuantity: 30, donatedQuantity: 0, repurposedQuantity: 0 })]
  const movements = [{ type: 'usage', itemName: 'Rice', unit: 'kg', quantity: -15, createdAt: at('2026-12-10') }, { type: 'addition', itemName: 'Rice', unit: 'kg', quantity: 50, createdAt: at('2026-12-10') }]
  const a = buildAnalytics({ now, items: stock, recipes: [pulao], records, movements })
  assert.equal(a.weekly.length, 6)
  assert.deepEqual([a.weekly[5].discarded, a.weekly[5].diverted, a.weekly[5].wasteCost], [10, 13, 324])
  assert.deepEqual(a.usage, [{ label: 'Rice', unit: 'kg', quantity: 15 }])
  assert.equal(a.prevention.current.diversionRate, 56.52)
  assert.equal(a.prevention.previous.diversionRate, 0)
})

test('inventory changes are logged as movements when a log model is supplied', async () => {
  const logged = []
  const saved = { _id: 'i1', name: 'Rice', category: 'Pantry', quantity: 5, unit: 'kg', purchaseDate: at('2026-12-01'), expiryDate: at('2027-01-01') }
  const controller = createInventoryController({
    clock: () => now,
    InventoryModel: { create: async () => saved, findOne: async () => ({ ...saved, quantity: 9 }), findOneAndUpdate: async () => saved, deleteOne: async () => ({ deletedCount: 1 }) },
    MovementModel: { create: async (entry) => logged.push(entry) },
  })
  const res = { status(c) { this.code = c; return this }, json(b) { this.body = b; return this } }
  const req = { userId: '64b000000000000000000001', params: { id: '64d000000000000000000001' }, body: { name: 'Rice', category: 'Pantry', quantity: 5, unit: 'kg', purchaseDate: '2026-12-01', expiryDate: '2027-01-01' } }
  await controller.create(req, res, assert.fail)
  await controller.update(req, res, assert.fail)
  await controller.remove(req, res, assert.fail)
  assert.deepEqual(logged.map((m) => [m.type, m.quantity]), [['addition', 5], ['adjustment', -4], ['deduction', -9]])
})

test('new endpoints require authentication', async () => {
  const server = app.listen(0)
  try {
    for (const path of ['/api/dashboard/ledger', '/api/dashboard/analytics', '/api/dashboard/actions', '/api/stock/movements', '/api/stock/alerts', '/api/stock/thresholds']) {
      assert.equal((await fetch(`http://127.0.0.1:${server.address().port}${path}`)).status, 401, path)
    }
  } finally { server.close() }
})

test('FEFO recipe deductions are logged as usage movements per batch', async () => {
  const { createRecipesController } = await import('../recipes/recipesController.js')
  const logged = []
  const recipe = { _id: 'r1', name: 'Rice Bowl', defaultPortions: 10, ingredients: [{ name: 'Rice', quantityPerPortion: 1, unit: 'kg' }] }
  const controller = createRecipesController({
    clock: () => now,
    RecipeModel: { findOne: async () => recipe },
    InventoryModel: { find: async () => [{ ...item('Rice', 20, '2027-06-01'), _id: 'late' }, { ...item('Rice', 6, '2026-12-20'), _id: 'early' }], updateOne: async () => {}, deleteOne: async () => {} },
    MovementModel: { create: async (entry) => logged.push(entry) },
  })
  const res = { status(c) { this.code = c; return this }, json(b) { this.body = b; return this } }
  await controller.prepare({ userId: '64b000000000000000000001', params: { id: '64d000000000000000000001' }, body: { portions: 10 } }, res, assert.fail)
  assert.equal(res.code, 200)
  assert.deepEqual(logged.map((m) => [m.type, m.quantity, m.owner]), [['usage', -6, '64b000000000000000000001'], ['usage', -4, '64b000000000000000000001']])
})

test('movement history and thresholds are queried per signed-in user', async () => {
  const { createStockController } = await import('../stock/stockController.js')
  const queries = []
  const rows = (name) => ({ find: (q) => { queries.push([name, q]); const p = Promise.resolve([]); p.sort = () => ({ limit: () => Promise.resolve([]) }); return p } })
  const controller = createStockController({ MovementModel: rows('movements'), ThresholdModel: rows('thresholds') })
  const res = { status(c) { this.code = c; return this }, json(b) { this.body = b; return this } }
  await controller.movements({ userId: 'u1' }, res, assert.fail)
  await controller.thresholds({ userId: 'u1' }, res, assert.fail)
  assert.deepEqual(queries, [['movements', { owner: 'u1' }], ['thresholds', { owner: 'u1' }]])
})
