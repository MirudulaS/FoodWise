import mongoose from 'mongoose'

export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner']
export const RECORD_UNITS = ['kg', 'g', 'litre', 'ml', 'pieces', 'meals']

const dailyFoodRecordSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    mealName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    mealKey: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 120,
    },
    date: {
      type: Date,
      required: true,
      index: true,
    },
    preparedQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    consumedQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    wastedQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    unit: {
      type: String,
      required: true,
      enum: RECORD_UNITS,
    },
    // wastedQuantity = food actually discarded; donated/repurposed food is diverted, not wasted.
    donatedQuantity: { type: Number, min: 0, default: 0 },
    repurposedQuantity: { type: Number, min: 0, default: 0 },
    mealSlot: { type: String, enum: [...MEAL_SLOTS, null], default: null },
  },
  { timestamps: true },
)

dailyFoodRecordSchema.index({ owner: 1, date: -1 })
dailyFoodRecordSchema.index({ owner: 1, mealKey: 1, unit: 1, date: -1 })

const DailyFoodRecord = mongoose.model('DailyFoodRecord', dailyFoodRecordSchema)

export default DailyFoodRecord
