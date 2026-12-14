import mongoose from 'mongoose'
import { INVENTORY_UNITS } from '../../inventory/models/InventoryItem.js'

const schema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    nameKey: { type: String, required: true, lowercase: true, trim: true },
    unit: { type: String, required: true, enum: INVENTORY_UNITS },
    minimum: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
)
schema.index({ owner: 1, nameKey: 1, unit: 1 }, { unique: true })

export default mongoose.model('StockThreshold', schema)
