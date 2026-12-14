import {
  INVENTORY_CATEGORIES,
  INVENTORY_UNITS,
} from './models/InventoryItem.js'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const FIELDS = ['name', 'category', 'quantity', 'unit', 'purchaseDate', 'expiryDate']

function parseDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return null

  const date = new Date(`${value}T00:00:00.000Z`)
  return date.toISOString().slice(0, 10) === value ? date : null
}

export function validateInventoryItem(input = {}) {
  const errors = {}
  const value = {}

  for (const field of FIELDS) {
    if (!(field in input)) {
      errors[field] = 'This field is required.'
    }
  }

  const name = typeof input.name === 'string' ? input.name.trim() : ''
  if (!name || name.length > 100) {
    errors.name = 'Enter a name between 1 and 100 characters.'
  } else {
    value.name = name
  }

  if (!INVENTORY_CATEGORIES.includes(input.category)) {
    errors.category = 'Choose a valid category.'
  } else {
    value.category = input.category
  }

  if (
    typeof input.quantity !== 'number' ||
    !Number.isFinite(input.quantity) ||
    input.quantity <= 0
  ) {
    errors.quantity = 'Quantity must be a positive number.'
  } else {
    value.quantity = input.quantity
  }

  if (!INVENTORY_UNITS.includes(input.unit)) {
    errors.unit = 'Choose a valid unit.'
  } else {
    value.unit = input.unit
  }

  if (input.unitCost !== undefined && input.unitCost !== null) {
    if (typeof input.unitCost !== 'number' || !Number.isFinite(input.unitCost) || input.unitCost < 0) {
      errors.unitCost = 'Cost per unit must be zero or greater.'
    } else {
      value.unitCost = input.unitCost
    }
  }

  const purchaseDate = parseDate(input.purchaseDate)
  const expiryDate = parseDate(input.expiryDate)

  if (!purchaseDate) {
    errors.purchaseDate = 'Enter a valid purchase date.'
  } else {
    value.purchaseDate = purchaseDate
  }
  if (!expiryDate) {
    errors.expiryDate = 'Enter a valid expiry date.'
  } else {
    value.expiryDate = expiryDate
  }
  if (purchaseDate && expiryDate && expiryDate < purchaseDate) {
    errors.expiryDate = 'Expiry date cannot be earlier than purchase date.'
  }

  return { errors, value }
}
