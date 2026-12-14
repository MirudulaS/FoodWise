import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import InventoryItem, {
  INVENTORY_CATEGORIES,
  INVENTORY_UNITS,
} from './models/InventoryItem.js'
import {
  createInventoryController,
  getExpiryStatus,
} from './inventoryController.js'
import { validateInventoryItem } from './inventoryValidation.js'
import { requireAuth } from '../../middleware/requireAuth.js'
import app from '../../app.js'

const userA = '64b000000000000000000001'
const userB = '64b000000000000000000002'
const itemId = '64c000000000000000000001'
const today = new Date('2026-12-13T10:00:00.000Z')

function makeItem(overrides = {}) {
  return {
    _id: itemId,
    name: 'Apples',
    category: 'Produce',
    quantity: 3,
    unit: 'pieces',
    purchaseDate: new Date('2026-12-10T00:00:00.000Z'),
    expiryDate: new Date('2026-12-15T00:00:00.000Z'),
    createdAt: today,
    updatedAt: today,
    ...overrides,
  }
}

function makeResponse() {
  return {
    statusCode: undefined,
    body: undefined,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

const validPayload = {
  name: 'Apples',
  category: 'Produce',
  quantity: 3,
  unit: 'pieces',
  purchaseDate: '2026-12-10',
  expiryDate: '2026-12-15',
}

test('inventory model enforces owner, unit, category, positive quantity, and timestamps', () => {
  const owner = InventoryItem.schema.path('owner')
  const quantity = InventoryItem.schema.path('quantity')

  assert.equal(owner.isRequired, true)
  assert.equal(owner.options.index, true)
  assert.deepEqual(InventoryItem.schema.path('unit').enumValues, INVENTORY_UNITS)
  assert.deepEqual(InventoryItem.schema.path('category').enumValues, INVENTORY_CATEGORIES)
  assert.equal(quantity.options.min, Number.MIN_VALUE)
  assert.equal(InventoryItem.schema.options.timestamps, true)
})

test('inventory validation accepts valid data and rejects invalid quantities and dates', () => {
  const valid = validateInventoryItem({ ...validPayload, name: '  Apples  ' })
  assert.deepEqual(valid.errors, {})
  assert.equal(valid.value.name, 'Apples')
  assert.ok(valid.value.purchaseDate instanceof Date)

  const invalid = validateInventoryItem({
    ...validPayload,
    quantity: 0,
    unit: 'box',
    purchaseDate: '2026-12-10',
    expiryDate: '2026-12-09',
    category: 'Unknown',
  })
  assert.deepEqual(
    Object.keys(invalid.errors).sort(),
    ['category', 'expiryDate', 'quantity', 'unit'],
  )
  assert.ok(
    validateInventoryItem({ ...validPayload, purchaseDate: '2026-02-30' })
      .errors.purchaseDate,
  )
})

test('expiry status uses UTC day boundaries and includes the three-day window', () => {
  assert.equal(getExpiryStatus('2026-12-12T00:00:00.000Z', today), 'expired')
  assert.equal(getExpiryStatus('2026-12-13T23:59:00.000Z', today), 'expiring')
  assert.equal(getExpiryStatus('2026-12-16T00:00:00.000Z', today), 'expiring')
  assert.equal(getExpiryStatus('2026-12-17T00:00:00.000Z', today), 'fresh')
})

test('create assigns ownership from the authenticated request, not the payload', async () => {
  let created
  const controller = createInventoryController({
    InventoryModel: {
      create: async (data) => {
        created = data
        return makeItem({ owner: data.owner })
      },
    },
    clock: () => today,
  })
  const response = makeResponse()

  await controller.create(
    { userId: userA, body: { ...validPayload, owner: userB } },
    response,
    assert.fail,
  )

  assert.equal(response.statusCode, 201)
  assert.equal(created.owner, userA)
  assert.equal(created.owner === userB, false)
  assert.equal(response.body.item.status, 'expiring')
})

test('list and summary only query the authenticated user and group quantities by unit', async () => {
  const queries = []
  const userItems = [
    makeItem({ unit: 'kg', quantity: 2, expiryDate: new Date('2026-12-12T00:00:00.000Z') }),
    makeItem({ _id: '64c000000000000000000002', unit: 'g', quantity: 500 }),
    makeItem({ _id: '64c000000000000000000003', unit: 'kg', quantity: 1 }),
  ]
  const controller = createInventoryController({
    InventoryModel: {
      find: async (criteria) => {
        queries.push(criteria)
        assert.deepEqual(criteria, { owner: userA })
        return userItems
      },
    },
    clock: () => today,
  })
  const listResponse = makeResponse()
  await controller.list({ userId: userA }, listResponse, assert.fail)

  const summaryResponse = makeResponse()
  await controller.summary({ userId: userA }, summaryResponse, assert.fail)

  assert.equal(queries.length, 2)
  assert.equal(listResponse.body.items.length, userItems.length)
  assert.deepEqual(summaryResponse.body, {
    totalItems: 3,
    quantities: [
      { unit: 'kg', quantity: 3 },
      { unit: 'g', quantity: 500 },
    ],
    expiredCount: 1,
    expiringCount: 2,
  })
})

test('update and delete include both item ID and authenticated owner', async () => {
  const criteria = []
  const controller = createInventoryController({
    InventoryModel: {
      findOneAndUpdate: async (query) => {
        criteria.push(query)
        return null
      },
      deleteOne: async (query) => {
        criteria.push(query)
        return { deletedCount: 0 }
      },
    },
  })
  const updateResponse = makeResponse()
  await controller.update(
    { userId: userA, params: { id: itemId }, body: validPayload },
    updateResponse,
    assert.fail,
  )
  const deleteResponse = makeResponse()
  await controller.remove(
    { userId: userA, params: { id: itemId } },
    deleteResponse,
    assert.fail,
  )

  assert.equal(updateResponse.statusCode, 404)
  assert.equal(deleteResponse.statusCode, 404)
  assert.deepEqual(criteria, [
    { _id: itemId, owner: userA },
    { _id: itemId, owner: userA },
  ])
})

test('invalid IDs and invalid create payloads return 400 before database operations', async () => {
  let queried = false
  const controller = createInventoryController({
    InventoryModel: {
      create: async () => {
        queried = true
      },
      findOneAndUpdate: async () => {
        queried = true
      },
    },
  })
  const invalidCreate = makeResponse()
  await controller.create({ userId: userA, body: { ...validPayload, quantity: -2 } }, invalidCreate, assert.fail)

  const invalidId = makeResponse()
  await controller.update(
    { userId: userA, params: { id: 'not-an-object-id' }, body: validPayload },
    invalidId,
    assert.fail,
  )

  assert.equal(invalidCreate.statusCode, 400)
  assert.equal(invalidId.statusCode, 400)
  assert.equal(queried, false)
})

test('all inventory API routes require a valid bearer token', async () => {
  process.env.JWT_SECRET = 'test-only-jwt-secret-with-at-least-32-characters'
  const server = app.listen(0)
  await once(server, 'listening')
  const baseUrl = `http://127.0.0.1:${server.address().port}`

  try {
    const requests = [
      ['GET', '/api/inventory'],
      ['GET', '/api/inventory/summary'],
      ['POST', '/api/inventory'],
      ['PUT', `/api/inventory/${itemId}`],
      ['DELETE', `/api/inventory/${itemId}`],
    ]

    for (const [method, path] of requests) {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: method === 'POST' || method === 'PUT' ? JSON.stringify(validPayload) : undefined,
      })
      assert.equal(response.status, 401, `${method} ${path}`)
    }

    const health = await fetch(`${baseUrl}/api/health`)
    assert.equal(health.status, 200)
  } finally {
    server.close()
    await once(server, 'close')
  }
})
