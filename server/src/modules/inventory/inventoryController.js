import mongoose from 'mongoose'
import InventoryItem from './models/InventoryItem.js'
import StockMovement from '../stock/models/StockMovement.js'
import { recordMovement } from '../stock/stockLog.js'
import { validateInventoryItem } from './inventoryValidation.js'

const DAY_IN_MS = 24 * 60 * 60 * 1000

function startOfUtcDay(date) {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
}

export function getExpiryStatus(expiryDate, now = new Date()) {
  const expiryDay = startOfUtcDay(new Date(expiryDate))
  const today = startOfUtcDay(now)

  if (expiryDay < today) return 'expired'
  if (expiryDay <= today + 3 * DAY_IN_MS) return 'expiring'
  return 'fresh'
}

function serializeItem(item, now) {
  const source = item.toObject ? item.toObject() : item
  return {
    id: source._id.toString(),
    name: source.name,
    category: source.category,
    quantity: source.quantity,
    unit: source.unit,
    unitCost: source.unitCost ?? null,
    purchaseDate: new Date(source.purchaseDate).toISOString().slice(0, 10),
    expiryDate: new Date(source.expiryDate).toISOString().slice(0, 10),
    status: getExpiryStatus(source.expiryDate, now),
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
  }
}

function validObjectId(id) {
  return mongoose.isValidObjectId(id)
}

export function createInventoryController({ InventoryModel = InventoryItem, MovementModel = null, clock = () => new Date() } = {}) {
  async function list(req, res, next) {
    try {
      const items = await InventoryModel.find({ owner: req.userId })
      const now = clock()
      items.sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate))
      return res.status(200).json({ items: items.map((item) => serializeItem(item, now)) })
    } catch (error) {
      return next(error)
    }
  }

  async function create(req, res, next) {
    const { errors, value } = validateInventoryItem(req.body)
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please correct the highlighted fields.', errors })
    }

    try {
      const item = await InventoryModel.create({ ...value, owner: req.userId })
      await recordMovement(MovementModel, { owner: req.userId, type: 'addition', itemName: item.name, unit: item.unit, quantity: item.quantity, note: 'New batch added' })
      return res.status(201).json({ item: serializeItem(item, clock()) })
    } catch (error) {
      return next(error)
    }
  }

  async function update(req, res, next) {
    const { errors, value } = validateInventoryItem(req.body)
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please correct the highlighted fields.', errors })
    }
    if (!validObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid inventory item ID.' })
    }

    try {
      const before = MovementModel ? await InventoryModel.findOne({ _id: req.params.id, owner: req.userId }) : null
      const item = await InventoryModel.findOneAndUpdate(
        { _id: req.params.id, owner: req.userId },
        value,
        { new: true, runValidators: true },
      )
      if (!item) return res.status(404).json({ message: 'Inventory item not found.' })
      if (before && before.quantity !== item.quantity) {
        await recordMovement(MovementModel, { owner: req.userId, type: 'adjustment', itemName: item.name, unit: item.unit, quantity: item.quantity - before.quantity, note: 'Quantity edited' })
      }

      return res.status(200).json({ item: serializeItem(item, clock()) })
    } catch (error) {
      return next(error)
    }
  }

  async function remove(req, res, next) {
    if (!validObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid inventory item ID.' })
    }

    try {
      const before = MovementModel ? await InventoryModel.findOne({ _id: req.params.id, owner: req.userId }) : null
      const result = await InventoryModel.deleteOne({
        _id: req.params.id,
        owner: req.userId,
      })
      if (result.deletedCount === 0) {
        return res.status(404).json({ message: 'Inventory item not found.' })
      }

      if (before) await recordMovement(MovementModel, { owner: req.userId, type: 'deduction', itemName: before.name, unit: before.unit, quantity: -before.quantity, note: 'Batch removed from inventory' })
      return res.status(200).json({ message: 'Inventory item deleted.' })
    } catch (error) {
      return next(error)
    }
  }

  async function summary(req, res, next) {
    try {
      const items = await InventoryModel.find({ owner: req.userId })
      const now = clock()
      const quantities = new Map()
      let expiredCount = 0
      let expiringCount = 0

      for (const item of items) {
        quantities.set(item.unit, (quantities.get(item.unit) || 0) + item.quantity)
        const status = getExpiryStatus(item.expiryDate, now)
        if (status === 'expired') expiredCount += 1
        if (status === 'expiring') expiringCount += 1
      }

      return res.status(200).json({
        totalItems: items.length,
        quantities: Array.from(quantities, ([unit, quantity]) => ({ unit, quantity })),
        expiredCount,
        expiringCount,
      })
    } catch (error) {
      return next(error)
    }
  }

  return { list, create, update, remove, summary }
}

const inventoryController = createInventoryController({ MovementModel: StockMovement })

export const listInventory = inventoryController.list
export const createInventoryItem = inventoryController.create
export const updateInventoryItem = inventoryController.update
export const deleteInventoryItem = inventoryController.remove
export const getInventorySummary = inventoryController.summary
