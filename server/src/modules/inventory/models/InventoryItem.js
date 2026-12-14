import mongoose from 'mongoose'

export const INVENTORY_CATEGORIES = [
  'Produce',
  'Dairy',
  'Meat & seafood',
  'Grains & bakery',
  'Pantry',
  'Frozen',
  'Other',
]

export const INVENTORY_UNITS = ['kg', 'g', 'litre', 'ml', 'pieces']

const inventoryItemSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    category: {
      type: String,
      required: true,
      enum: INVENTORY_CATEGORIES,
    },
    quantity: {
      type: Number,
      required: true,
      min: Number.MIN_VALUE,
    },
    unit: {
      type: String,
      required: true,
      enum: INVENTORY_UNITS,
    },
    unitCost: {
      type: Number,
      min: 0,
    },
    purchaseDate: {
      type: Date,
      required: true,
    },
    expiryDate: {
      type: Date,
      required: true,
      index: true,
    },
  },
  { timestamps: true },
)

const InventoryItem = mongoose.model('InventoryItem', inventoryItemSchema)

export default InventoryItem
