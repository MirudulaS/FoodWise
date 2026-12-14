import { INVENTORY_UNITS } from '../inventory/models/InventoryItem.js'

export function validateRecipe(input = {}) {
  const errors = {}
  const value = {}
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  if (!name || name.length > 100) errors.name = 'Enter a recipe name between 1 and 100 characters.'
  else value.name = name

  const portions = input.defaultPortions
  if (typeof portions !== 'number' || !Number.isFinite(portions) || portions < 1) errors.defaultPortions = 'Portions must be at least 1.'
  else value.defaultPortions = portions

  if (!Array.isArray(input.ingredients) || input.ingredients.length < 1 || input.ingredients.length > 30) {
    errors.ingredients = 'Add between 1 and 30 ingredients.'
  } else {
    const seen = new Set()
    value.ingredients = []
    for (const row of input.ingredients) {
      const ingName = typeof row?.name === 'string' ? row.name.trim() : ''
      const key = `${ingName.toLowerCase()}|${row?.unit}`
      if (!ingName || ingName.length > 100 || typeof row.quantityPerPortion !== 'number' || !(row.quantityPerPortion > 0) || !INVENTORY_UNITS.includes(row.unit)) {
        errors.ingredients = 'Every ingredient needs a name, a positive quantity per portion and a valid unit.'
        break
      }
      if (seen.has(key)) { errors.ingredients = `${ingName} is listed twice with the same unit.`; break }
      seen.add(key)
      value.ingredients.push({ name: ingName, quantityPerPortion: row.quantityPerPortion, unit: row.unit })
    }
  }
  return { errors, value }
}
