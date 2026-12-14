import mongoose from 'mongoose'
import DailyFoodRecord from './models/DailyFoodRecord.js'
import {
  normalizeMealName,
  validateDailyFoodRecord,
  parseDateOnly,
} from './dailyFoodRecordValidation.js'
import { calculateLeftover } from './dailyFoodRecordService.js'
import { estimateDemand } from './demandEstimationService.js'

function serializeRecord(record) {
  const source = record.toObject ? record.toObject() : record
  const date = new Date(source.date).toISOString().slice(0, 10)
  return {
    id: source._id.toString(),
    mealName: source.mealName,
    date,
    preparedQuantity: source.preparedQuantity,
    consumedQuantity: source.consumedQuantity,
    wastedQuantity: source.wastedQuantity,
    leftoverQuantity: calculateLeftover(source),
    unit: source.unit,
    mealSlot: source.mealSlot ?? null,
    donatedQuantity: source.donatedQuantity ?? 0,
    repurposedQuantity: source.repurposedQuantity ?? 0,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
  }
}

export function createRecordsController({
  RecordModel = DailyFoodRecord,
  estimator = estimateDemand,
} = {}) {
  async function list(req, res, next) {
    try {
      const records = await RecordModel.find({ owner: req.userId }).sort({ date: -1 })
      return res.status(200).json({ records: records.map(serializeRecord) })
    } catch (error) {
      return next(error)
    }
  }

  async function create(req, res, next) {
    const { errors, value } = validateDailyFoodRecord(req.body)
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please correct the highlighted fields.', errors })
    }

    try {
      const record = await RecordModel.create({ ...value, owner: req.userId })
      return res.status(201).json({ record: serializeRecord(record) })
    } catch (error) {
      return next(error)
    }
  }

  async function update(req, res, next) {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid daily record ID.' })
    }

    const { errors, value } = validateDailyFoodRecord(req.body)
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please correct the highlighted fields.', errors })
    }

    try {
      const record = await RecordModel.findOneAndUpdate(
        { _id: req.params.id, owner: req.userId },
        value,
        { new: true, runValidators: true },
      )
      if (!record) return res.status(404).json({ message: 'Daily food record not found.' })
      return res.status(200).json({ record: serializeRecord(record) })
    } catch (error) {
      return next(error)
    }
  }

  async function remove(req, res, next) {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid daily record ID.' })
    }

    try {
      const result = await RecordModel.deleteOne({
        _id: req.params.id,
        owner: req.userId,
      })
      if (result.deletedCount === 0) {
        return res.status(404).json({ message: 'Daily food record not found.' })
      }
      return res.status(200).json({ message: 'Daily food record deleted.' })
    } catch (error) {
      return next(error)
    }
  }

  async function estimate(req, res, next) {
    const {
      mealName,
      selectedDate,
      plannedPreparation,
      unit,
    } = req.body || {}

    const errors = {}
    if (typeof mealName !== 'string' || !mealName.trim()) {
      errors.mealName = 'Enter a meal name.'
    }
    if (!parseDateOnly(selectedDate)) {
      errors.selectedDate = 'Enter a valid selected date.'
    }
    if (
      typeof plannedPreparation !== 'number' ||
      !Number.isFinite(plannedPreparation) ||
      plannedPreparation < 0
    ) {
      errors.plannedPreparation = 'Planned preparation must be zero or greater.'
    }
    if (!['kg', 'g', 'litre', 'ml', 'pieces', 'meals'].includes(unit)) {
      errors.unit = 'Choose a valid unit.'
    }
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please correct the highlighted fields.', errors })
    }

    try {
      const mealKey = normalizeMealName(mealName)
      const selected = parseDateOnly(selectedDate)
      const records = await RecordModel.find({
        owner: req.userId,
        mealKey,
        unit,
        date: { $lt: selected },
      }).sort({ date: -1 })

      const result = estimator({
        records,
        mealName: mealName.trim(),
        selectedDate,
        plannedPreparation,
        unit,
      })
      return res.status(200).json({ estimate: result })
    } catch (error) {
      return next(error)
    }
  }

  return { list, create, update, remove, estimate }
}

const recordsController = createRecordsController()

export const listDailyFoodRecords = recordsController.list
export const createDailyFoodRecord = recordsController.create
export const updateDailyFoodRecord = recordsController.update
export const deleteDailyFoodRecord = recordsController.remove
export const estimateDemandAndSurplus = recordsController.estimate
