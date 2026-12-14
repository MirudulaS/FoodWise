import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import app from '../../app.js'
import DailyFoodRecord, { RECORD_UNITS } from './models/DailyFoodRecord.js'
import {
  normalizeMealName,
  validateDailyFoodRecord,
} from './dailyFoodRecordValidation.js'
import { calculateLeftover } from './dailyFoodRecordService.js'
import { estimateDemand } from './demandEstimationService.js'
import { createRecordsController } from './recordsController.js'

const userA = '64b000000000000000000001'
const userB = '64b000000000000000000002'
const recordId = '64d000000000000000000001'
const validPayload = {
  mealName: 'Vegetable Curry',
  date: '2026-12-13',
  preparedQuantity: 10,
  consumedQuantity: 7,
  wastedQuantity: 1,
  unit: 'kg',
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

function makeRecord(overrides = {}) {
  return {
    _id: recordId,
    mealName: 'Vegetable Curry',
    mealKey: 'vegetable curry',
    date: new Date('2026-12-06T00:00:00.000Z'),
    preparedQuantity: 10,
    consumedQuantity: 7,
    wastedQuantity: 1,
    unit: 'kg',
    createdAt: new Date('2026-12-07T00:00:00.000Z'),
    updatedAt: new Date('2026-12-07T00:00:00.000Z'),
    ...overrides,
  }
}

test('daily record model enforces owner, units, quantities and indexes', () => {
  assert.equal(DailyFoodRecord.schema.path('owner').isRequired, true)
  assert.equal(DailyFoodRecord.schema.path('owner').options.index, true)
  assert.deepEqual(DailyFoodRecord.schema.path('unit').enumValues, RECORD_UNITS)
  assert.equal(DailyFoodRecord.schema.path('preparedQuantity').options.min, 0)
  assert.equal(DailyFoodRecord.schema.path('consumedQuantity').options.min, 0)
  assert.equal(DailyFoodRecord.schema.path('wastedQuantity').options.min, 0)
  assert.equal(DailyFoodRecord.schema.options.timestamps, true)
})

test('record validation normalizes names and rejects invalid quantities or dates', () => {
  const valid = validateDailyFoodRecord({
    ...validPayload,
    mealName: '  Vegetable Curry  ',
  })
  assert.deepEqual(valid.errors, {})
  assert.equal(valid.value.mealName, 'Vegetable Curry')
  assert.equal(valid.value.mealKey, 'vegetable curry')

  const invalid = validateDailyFoodRecord({
    mealName: '',
    date: '2026-02-30',
    preparedQuantity: 5,
    consumedQuantity: 4,
    wastedQuantity: 2,
    unit: 'bowl',
  })
  assert.deepEqual(
    Object.keys(invalid.errors).sort(),
    ['consumedQuantity', 'date', 'mealName', 'unit'],
  )
})

test('leftover quantity is prepared minus consumed minus wasted', () => {
  assert.equal(calculateLeftover({
    preparedQuantity: 12,
    consumedQuantity: 8,
    wastedQuantity: 2,
  }), 2)
  assert.equal(normalizeMealName('  Tomato Soup '), 'tomato soup')
})

test('same-weekday estimate uses up to five prior records and excludes selected/future dates', () => {
  const records = [
    makeRecord({ date: new Date('2026-12-13T00:00:00.000Z'), consumedQuantity: 99 }),
    makeRecord({ date: new Date('2026-12-14T00:00:00.000Z'), consumedQuantity: 99 }),
    makeRecord({ date: new Date('2026-12-06T00:00:00.000Z'), consumedQuantity: 6 }),
    makeRecord({ date: new Date('2026-11-29T00:00:00.000Z'), consumedQuantity: 8 }),
    makeRecord({ date: new Date('2026-11-22T00:00:00.000Z'), consumedQuantity: 10 }),
    makeRecord({ date: new Date('2026-11-15T00:00:00.000Z'), consumedQuantity: 12 }),
    makeRecord({ date: new Date('2026-11-08T00:00:00.000Z'), consumedQuantity: 14 }),
  ]

  const result = estimateDemand({
    records,
    mealName: 'Vegetable Curry',
    selectedDate: '2026-12-13',
    plannedPreparation: 12,
    unit: 'kg',
  })

  assert.equal(result.sufficientHistory, true)
  assert.equal(result.method, 'same-weekday')
  assert.equal(result.comparableRecordCount, 5)
  assert.equal(result.estimatedDemand, 10)
  assert.equal(result.potentialSurplus, 2)
  assert.equal(result.suggestedPreparationQuantity, 10)
  assert.match(result.disclaimer, /not (?:a )?guaranteed/i)
})

test('fallback estimate uses up to seven records when fewer than three weekday records exist', () => {
  const records = [
    makeRecord({ date: new Date('2026-12-12T00:00:00.000Z'), consumedQuantity: 4 }),
    makeRecord({ date: new Date('2026-12-10T00:00:00.000Z'), consumedQuantity: 6 }),
    makeRecord({ date: new Date('2026-12-08T00:00:00.000Z'), consumedQuantity: 8 }),
  ]

  const result = estimateDemand({
    records,
    mealName: 'Vegetable Curry',
    selectedDate: '2026-12-13',
    plannedPreparation: 10,
    unit: 'kg',
  })

  assert.equal(result.sufficientHistory, true)
  assert.equal(result.method, 'recent-seven')
  assert.equal(result.comparableRecordCount, 3)
  assert.equal(result.estimatedDemand, 6)
  assert.equal(result.potentialSurplus, 4)
})

test('insufficient history returns no invented demand or surplus', () => {
  const result = estimateDemand({
    records: [
      makeRecord({ consumedQuantity: 5 }),
      makeRecord({
        _id: '64d000000000000000000002',
        date: new Date('2026-12-05T00:00:00.000Z'),
        consumedQuantity: 7,
      }),
    ],
    mealName: 'Vegetable Curry',
    selectedDate: '2026-12-13',
    plannedPreparation: 10,
    unit: 'kg',
  })

  assert.equal(result.sufficientHistory, false)
  assert.equal(result.estimatedDemand, null)
  assert.equal(result.potentialSurplus, null)
  assert.equal(result.suggestedPreparationQuantity, null)
  assert.match(result.reason, /More data is needed/)
})

test('estimation ignores records for a different meal or unit', () => {
  const result = estimateDemand({
    records: [
      makeRecord({ mealName: 'Rice Bowl', consumedQuantity: 100 }),
      makeRecord({ mealName: 'Vegetable Curry', unit: 'litre', consumedQuantity: 100 }),
    ],
    mealName: 'Vegetable Curry',
    selectedDate: '2026-12-13',
    plannedPreparation: 10,
    unit: 'kg',
  })

  assert.equal(result.sufficientHistory, false)
  assert.equal(result.comparableRecordCount, 0)
})

test('create assigns owner from request and update/delete query by owner and record id', async () => {
  let created
  const queries = []
  const controller = createRecordsController({
    RecordModel: {
      create: async (data) => {
        created = data
        return makeRecord({ owner: data.owner })
      },
      findOneAndUpdate: async (query) => {
        queries.push(query)
        return null
      },
      deleteOne: async (query) => {
        queries.push(query)
        return { deletedCount: 0 }
      },
    },
  })

  const createResponse = makeResponse()
  await controller.create(
    { userId: userA, body: { ...validPayload, owner: userB } },
    createResponse,
    assert.fail,
  )
  assert.equal(createResponse.statusCode, 201)
  assert.equal(created.owner, userA)
  assert.equal(created.owner === userB, false)
  assert.equal(createResponse.body.record.leftoverQuantity, 2)

  const updateResponse = makeResponse()
  await controller.update(
    { userId: userA, params: { id: recordId }, body: validPayload },
    updateResponse,
    assert.fail,
  )
  const deleteResponse = makeResponse()
  await controller.remove(
    { userId: userA, params: { id: recordId } },
    deleteResponse,
    assert.fail,
  )
  assert.equal(updateResponse.statusCode, 404)
  assert.equal(deleteResponse.statusCode, 404)
  assert.deepEqual(queries, [
    { _id: recordId, owner: userA },
    { _id: recordId, owner: userA },
  ])
})

test('list and estimate scope database history to the authenticated user', async () => {
  const queries = []
  const controller = createRecordsController({
    RecordModel: {
      find: (criteria) => {
        queries.push(criteria)
        return {
          sort: async () => [],
        }
      },
    },
  })

  const listResponse = makeResponse()
  await controller.list({ userId: userA }, listResponse, assert.fail)

  const estimateResponse = makeResponse()
  await controller.estimate({
    userId: userA,
    body: {
      mealName: 'Vegetable Curry',
      selectedDate: '2026-12-13',
      plannedPreparation: 10,
      unit: 'kg',
    },
  }, estimateResponse, assert.fail)

  assert.deepEqual(queries[0], { owner: userA })
  assert.deepEqual(queries[1].owner, userA)
  assert.equal(queries[1].mealKey, 'vegetable curry')
  assert.equal(queries[1].unit, 'kg')
  assert.ok(queries[1].date.$lt instanceof Date)
})

test('invalid record payload and estimation payload return 400 before database writes', async () => {
  let queried = false
  const controller = createRecordsController({
    RecordModel: {
      create: async () => {
        queried = true
      },
    },
  })

  const invalidRecord = makeResponse()
  await controller.create({
    userId: userA,
    body: { ...validPayload, consumedQuantity: 9, wastedQuantity: 3 },
  }, invalidRecord, assert.fail)

  const invalidEstimate = makeResponse()
  await controller.estimate({
    userId: userA,
    body: { mealName: '', selectedDate: 'bad', plannedPreparation: -1, unit: 'box' },
  }, invalidEstimate, assert.fail)

  assert.equal(invalidRecord.statusCode, 400)
  assert.equal(invalidEstimate.statusCode, 400)
  assert.equal(queried, false)
})

test('all records and estimation routes require bearer authentication', async () => {
  process.env.JWT_SECRET = 'test-only-jwt-secret-with-at-least-32-characters'
  const server = app.listen(0)
  await once(server, 'listening')
  const baseUrl = `http://127.0.0.1:${server.address().port}`

  try {
    for (const [method, path, body] of [
      ['GET', '/api/records'],
      ['POST', '/api/records', validPayload],
      ['PUT', `/api/records/${recordId}`, validPayload],
      ['DELETE', `/api/records/${recordId}`],
      ['POST', '/api/records/estimate', {
        mealName: 'Vegetable Curry',
        selectedDate: '2026-12-13',
        plannedPreparation: 10,
        unit: 'kg',
      }],
    ]) {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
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

test('estimate exposes the records that produced it (transparency)', () => {
  const records = [5, 12, 19].map((d, i) => makeRecord({ date: new Date(`2026-12-${String(d).padStart(2, '0')}T00:00:00.000Z`), consumedQuantity: 10 + i, wastedQuantity: 1 }))
  const result = estimateDemand({ records, mealName: 'Vegetable Curry', selectedDate: '2026-12-26', plannedPreparation: 20, unit: 'kg' })
  assert.equal(result.basis.length, 3)
  assert.deepEqual(result.basis[0], { date: '2026-12-19', consumed: 12, wasted: 1 })
})
