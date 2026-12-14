import { Router } from 'express'
import { requireAuth } from '../../middleware/requireAuth.js'
import {
  createInventoryItem,
  deleteInventoryItem,
  getInventorySummary,
  listInventory,
  updateInventoryItem,
} from './inventoryController.js'

const router = Router()

router.use(requireAuth)
router.get('/summary', getInventorySummary)
router.get('/', listInventory)
router.post('/', createInventoryItem)
router.put('/:id', updateInventoryItem)
router.delete('/:id', deleteInventoryItem)

export default router
