import assert from 'node:assert/strict'
import test from 'node:test'
import app from '../../app.js'
import { validateRecipe } from './recipeValidation.js'
import { checkAvailability, costPerPortion, planFefoDeduction, recommendRecipes } from './recipeService.js'
import { createRecipesController } from './recipesController.js'

const now = new Date('2026-12-13T10:00:00.000Z')
const stock = (id, name, quantity, expiry, unitCost, unit = 'kg') => ({ _id: id, name, quantity, unit, unitCost, expiryDate: new Date(`${expiry}T00:00:00.000Z`) })
const pulao = { _id: 'r1', name: 'Paneer Pulao', defaultPortions: 100, ingredients: [
  { name: 'Rice', quantityPerPortion: 0.15, unit: 'kg' }, { name: 'Paneer', quantityPerPortion: 0.08, unit: 'kg' }, { name: 'Onion', quantityPerPortion: 0.03, unit: 'kg' }] }

test('spec example: 100 portions need 15 kg rice, 8 kg paneer; paneer is 3 kg short', () => {
  const items = [stock('a', 'Rice', 20, '2027-06-01', 50), stock('b', 'Paneer', 5, '2026-12-15', 300), stock('c', 'Onion', 5, '2027-01-10', 30)]
  const { rows, ok } = checkAvailability(pulao, 100, items, now)
  assert.equal(ok, false)
  assert.deepEqual(rows.map((r) => [r.name, r.required, r.available, r.shortage]), [['Rice', 15, 20, 0], ['Paneer', 8, 5, 3], ['Onion', 3, 5, 0]])
})

test('expired batches and other units do not count as available stock', () => {
  const items = [stock('a', 'Rice', 20, '2026-12-01', 50), stock('b', 'rice', 9, '2027-06-01', 50, 'g')]
  assert.equal(checkAvailability(pulao, 100, items, now).rows[0].available, 0)
})

test('FEFO takes the earliest-expiring batch first and spills into the next', () => {
  const items = [stock('late', 'Rice', 10, '2027-03-01'), stock('early', 'Rice', 6, '2026-12-20'), stock('gone', 'Rice', 50, '2026-12-01')]
  const plan = planFefoDeduction(items, { name: 'Rice', unit: 'kg', quantity: 8 }, now)
  assert.deepEqual(plan.takes, [{ id: 'early', take: 6, remaining: 0 }, { id: 'late', take: 2, remaining: 8 }])
  assert.equal(plan.shortage, 0)
})

test('cost per portion uses the quantity-weighted batch price and flags missing prices', () => {
  const items = [stock('a', 'Rice', 10, '2027-06-01', 40), stock('b', 'Rice', 10, '2027-06-01', 60), stock('c', 'Paneer', 5, '2027-01-01', 300)]
  const cost = costPerPortion(pulao, items, now)
  assert.equal(cost.perPortion, 0.15 * 50 + 0.08 * 300)
  assert.equal(cost.complete, false)
})

test('recommendations rank by expiry urgency and check the other ingredients', () => {
  const curry = { _id: 'r2', name: 'Spinach Curry', defaultPortions: 10, ingredients: [{ name: 'Spinach', quantityPerPortion: 0.2, unit: 'kg' }] }
  const items = [stock('a', 'Paneer', 5, '2026-12-15', 300), stock('b', 'Spinach', 2, '2026-12-16', 80), stock('c', 'Rice', 20, '2027-06-01', 50)]
  const recs = recommendRecipes({ recipes: [curry, pulao], items, now })
  assert.deepEqual(recs.map((r) => r.recipeName), ['Paneer Pulao', 'Spinach Curry'])
  assert.equal(recs[0].canPrepare, false)
  assert.match(recs[0].reason, /Paneer expires in 2 days/)
  assert.equal(recs[1].canPrepare, true)
  assert.deepEqual(recommendRecipes({ recipes: [pulao], items: [stock('c', 'Rice', 20, '2027-06-01')], now }), [])
})

test('recipe validation rejects bad portions, units and duplicate ingredients', () => {
  assert.deepEqual(validateRecipe({ name: 'X', defaultPortions: 4, ingredients: [{ name: 'Rice', quantityPerPortion: 0.1, unit: 'kg' }] }).errors, {})
  assert.ok(validateRecipe({ name: '', defaultPortions: 0, ingredients: [] }).errors.name)
  assert.ok(validateRecipe({ name: 'X', defaultPortions: 4, ingredients: [{ name: 'Rice', quantityPerPortion: 0, unit: 'kg' }] }).errors.ingredients)
  assert.match(validateRecipe({ name: 'X', defaultPortions: 4, ingredients: [{ name: 'Rice', quantityPerPortion: 1, unit: 'kg' }, { name: 'rice', quantityPerPortion: 1, unit: 'kg' }] }).errors.ingredients, /twice/)
})

function harness(items) {
  const calls = []
  const InventoryModel = { find: async () => items, updateOne: async (...a) => calls.push(['update', ...a]), deleteOne: async (...a) => calls.push(['delete', ...a]) }
  const RecipeModel = { findOne: async () => pulao }
  const res = { status(c) { this.code = c; return this }, json(b) { this.body = b; return this } }
  return { calls, res, controller: createRecipesController({ InventoryModel, RecipeModel, clock: () => now }) }
}
const reqFor = (body) => ({ userId: '64b000000000000000000001', params: { id: '64d000000000000000000001' }, body })

test('prepare is refused with 409 and deducts nothing when stock is short', async () => {
  const { calls, res, controller } = harness([stock('a', 'Rice', 20, '2027-06-01'), stock('b', 'Paneer', 5, '2026-12-15'), stock('c', 'Onion', 5, '2027-01-10')])
  await controller.prepare(reqFor({ portions: 100 }), res, assert.fail)
  assert.equal(res.code, 409)
  assert.equal(res.body.check.rows.find((r) => r.name === 'Paneer').shortage, 3)
  assert.deepEqual(calls, [])
})

test('prepare deducts FEFO and removes emptied batches when stock is sufficient', async () => {
  const { calls, res, controller } = harness([stock('r-late', 'Rice', 20, '2027-06-01'), stock('p1', 'Paneer', 8, '2026-12-15'), stock('o1', 'Onion', 5, '2027-01-10')])
  await controller.prepare(reqFor({ portions: 100 }), res, assert.fail)
  assert.equal(res.code, 200)
  assert.deepEqual(calls.map((c) => [c[0], c[1]._id]), [['update', 'r-late'], ['delete', 'p1'], ['update', 'o1']])
  assert.deepEqual(calls[0][2], { $set: { quantity: 5 } })
})

test('check rejects non-positive portions', async () => {
  const { res, controller } = harness([])
  await controller.check(reqFor({ portions: 0 }), res, assert.fail)
  assert.equal(res.code, 400)
})

test('recipe routes require authentication', async () => {
  const server = app.listen(0)
  try {
    const r = await fetch(`http://127.0.0.1:${server.address().port}/api/recipes/recommendations`)
    assert.equal(r.status, 401)
  } finally { server.close() }
})
