import mongoose from 'mongoose'
import { INVENTORY_UNITS } from '../../inventory/models/InventoryItem.js'

const ingredientSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    quantityPerPortion: { type: Number, required: true, min: Number.MIN_VALUE },
    unit: { type: String, required: true, enum: INVENTORY_UNITS },
  },
  { _id: false },
)

const recipeSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    defaultPortions: { type: Number, required: true, min: 1 },
    ingredients: { type: [ingredientSchema], validate: (v) => v.length >= 1 },
  },
  { timestamps: true },
)

export default mongoose.model('Recipe', recipeSchema)
