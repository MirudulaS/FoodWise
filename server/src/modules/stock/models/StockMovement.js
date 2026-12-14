import mongoose from 'mongoose'

export const MOVEMENT_TYPES = ['addition', 'usage', 'adjustment', 'deduction']

const schema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, required: true, enum: MOVEMENT_TYPES },
    itemName: { type: String, required: true, trim: true, maxlength: 100 },
    unit: { type: String, required: true },
    quantity: { type: Number, required: true }, // signed change: + stock in, - stock out
    note: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true },
)
schema.index({ owner: 1, createdAt: -1 })

export default mongoose.model('StockMovement', schema)
