import mongoose from 'mongoose'
import InventoryItem, { INVENTORY_UNITS } from '../inventory/models/InventoryItem.js'
import StockMovement from './models/StockMovement.js'
import StockThreshold from './models/StockThreshold.js'
import { lowStockAlerts } from './stockService.js'

const plain = (x) => (x.toObject ? x.toObject() : x)

export function createStockController({ MovementModel = StockMovement, ThresholdModel = StockThreshold, InventoryModel = InventoryItem, clock = () => new Date() } = {}) {
  const guard = (fn) => async (req, res, next) => { try { return await fn(req, res) } catch (e) { return next(e) } }
  const threshold = (t) => ({ id: String(t._id), name: t.name, unit: t.unit, minimum: t.minimum })

  const movements = guard(async (req, res) => {
    const rows = await MovementModel.find({ owner: req.userId }).sort({ createdAt: -1 }).limit(100)
    return res.status(200).json({ movements: rows.map(plain).map((m) => ({ id: String(m._id), type: m.type, itemName: m.itemName, unit: m.unit, quantity: m.quantity, note: m.note || '', createdAt: m.createdAt })) })
  })

  const thresholds = guard(async (req, res) => {
    const rows = await ThresholdModel.find({ owner: req.userId })
    return res.status(200).json({ thresholds: rows.map(plain).map(threshold).sort((a, b) => a.name.localeCompare(b.name)) })
  })

  const setThreshold = guard(async (req, res) => {
    const { name, unit, minimum } = req.body || {}
    const errors = {}
    const trimmed = typeof name === 'string' ? name.trim() : ''
    if (!trimmed || trimmed.length > 100) errors.name = 'Enter an ingredient name.'
    if (!INVENTORY_UNITS.includes(unit)) errors.unit = 'Choose a valid unit.'
    if (typeof minimum !== 'number' || !Number.isFinite(minimum) || minimum < 0) errors.minimum = 'Minimum must be zero or greater.'
    if (Object.keys(errors).length) return res.status(400).json({ message: 'Please correct the highlighted fields.', errors })
    const saved = await ThresholdModel.findOneAndUpdate(
      { owner: req.userId, nameKey: trimmed.toLowerCase(), unit },
      { owner: req.userId, name: trimmed, nameKey: trimmed.toLowerCase(), unit, minimum },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    )
    return res.status(200).json({ threshold: threshold(plain(saved)) })
  })

  const removeThreshold = guard(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid threshold ID.' })
    const result = await ThresholdModel.deleteOne({ _id: req.params.id, owner: req.userId })
    return result.deletedCount ? res.status(200).json({ message: 'Threshold removed.' }) : res.status(404).json({ message: 'Threshold not found.' })
  })

  const alerts = guard(async (req, res) => {
    const [items, rows] = await Promise.all([InventoryModel.find({ owner: req.userId }), ThresholdModel.find({ owner: req.userId })])
    return res.status(200).json({ alerts: lowStockAlerts({ items: items.map(plain), thresholds: rows.map(plain), now: clock() }) })
  })

  return { movements, thresholds, setThreshold, removeThreshold, alerts }
}

export const stockHandlers = createStockController()
