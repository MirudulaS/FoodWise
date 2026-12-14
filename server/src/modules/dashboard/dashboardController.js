import InventoryItem from '../inventory/models/InventoryItem.js'
import DailyFoodRecord from '../records/models/DailyFoodRecord.js'
import Recipe from '../recipes/models/Recipe.js'
import StockMovement from '../stock/models/StockMovement.js'
import StockThreshold from '../stock/models/StockThreshold.js'
import { buildOverview } from './dashboardService.js'
import { buildLedger } from './ledgerService.js'
import { buildAnalytics } from './analyticsService.js'
import { buildActions } from './actionService.js'

const plain = (x) => (x.toObject ? x.toObject() : x)

export function createDashboardController({
  InventoryModel = InventoryItem, RecordModel = DailyFoodRecord, RecipeModel = Recipe,
  MovementModel = StockMovement, ThresholdModel = StockThreshold, clock = () => new Date(),
} = {}) {
  async function overview(req, res, next) {
    try {
      const now = clock()
      const [items, records] = await Promise.all([
        InventoryModel.find({ owner: req.userId }),
        RecordModel.find({ owner: req.userId }).sort({ date: -1 }),
      ])
      return res.status(200).json({ overview: buildOverview({ items, records, now }) })
    } catch (error) {
      return next(error)
    }
  }

  /** Loads the signed-in user's data once and hands it to a pure builder. */
  const insight = (key, build) => async (req, res, next) => {
    try {
      const now = clock()
      const owner = { owner: req.userId }
      const since = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000)
      const [items, records, recipes, thresholds, movements] = (await Promise.all([
        InventoryModel.find(owner), RecordModel.find(owner), RecipeModel.find(owner), ThresholdModel.find(owner),
        MovementModel.find({ ...owner, createdAt: { $gte: since } }),
      ])).map((rows) => rows.map(plain))
      return res.status(200).json({ [key]: build({ items, records, recipes, thresholds, movements, now }) })
    } catch (error) {
      return next(error)
    }
  }

  return { overview, ledger: insight('ledger', buildLedger), analytics: insight('analytics', buildAnalytics), actions: insight('actions', buildActions) }
}

export const dashboardHandlers = createDashboardController()
export const getDashboardOverview = dashboardHandlers.overview
