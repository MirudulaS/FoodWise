import { MEAL_SLOTS, RECORD_UNITS } from './models/DailyFoodRecord.js'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const QUANTITY_FIELDS = [
  'preparedQuantity',
  'consumedQuantity',
  'wastedQuantity',
]

export function normalizeMealName(mealName) {
  return typeof mealName === 'string' ? mealName.trim().toLowerCase() : ''
}

export function parseDateOnly(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return null
  const date = new Date(`${value}T00:00:00.000Z`)
  return date.toISOString().slice(0, 10) === value ? date : null
}

export function validateDailyFoodRecord(input = {}) {
  const errors = {}
  const value = {}

  const mealName = typeof input.mealName === 'string' ? input.mealName.trim() : ''
  if (!mealName || mealName.length > 120) {
    errors.mealName = 'Enter a meal name between 1 and 120 characters.'
  } else {
    value.mealName = mealName
    value.mealKey = normalizeMealName(mealName)
  }

  const date = parseDateOnly(input.date)
  if (!date) errors.date = 'Enter a valid date.'
  else value.date = date

  for (const field of QUANTITY_FIELDS) {
    const quantity = input[field]
    if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity < 0) {
      errors[field] = 'Quantity must be zero or greater.'
    } else {
      value[field] = quantity
    }
  }

  if (!RECORD_UNITS.includes(input.unit)) {
    errors.unit = 'Choose a valid unit.'
  } else {
    value.unit = input.unit
  }

  for (const field of ['donatedQuantity', 'repurposedQuantity']) {
    const quantity = input[field] ?? 0
    if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity < 0) {
      errors[field] = 'Quantity must be zero or greater.'
    } else {
      value[field] = quantity
    }
  }

  if (input.mealSlot !== undefined) {
    if (input.mealSlot === null || input.mealSlot === '') value.mealSlot = null
    else if (!MEAL_SLOTS.includes(input.mealSlot)) errors.mealSlot = 'Choose breakfast, lunch or dinner.'
    else value.mealSlot = input.mealSlot
  }

  const fields = ['preparedQuantity', 'consumedQuantity', 'wastedQuantity', 'donatedQuantity', 'repurposedQuantity']
  if (fields.every((field) => value[field] !== undefined)) {
    const accounted = value.consumedQuantity + value.wastedQuantity + value.donatedQuantity + value.repurposedQuantity
    if (accounted > value.preparedQuantity) {
      errors.consumedQuantity = value.donatedQuantity + value.repurposedQuantity > 0
        ? 'Consumed, discarded, donated and repurposed quantities cannot exceed prepared quantity.'
        : 'Consumed plus wasted quantity cannot exceed prepared quantity.'
    }
  }

  return { errors, value }
}
