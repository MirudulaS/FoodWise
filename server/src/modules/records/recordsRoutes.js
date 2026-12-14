import { Router } from 'express'
import { requireAuth } from '../../middleware/requireAuth.js'
import {
  createDailyFoodRecord,
  deleteDailyFoodRecord,
  estimateDemandAndSurplus,
  listDailyFoodRecords,
  updateDailyFoodRecord,
} from './recordsController.js'

const router = Router()

router.use(requireAuth)
router.post('/estimate', estimateDemandAndSurplus)
router.get('/', listDailyFoodRecords)
router.post('/', createDailyFoodRecord)
router.put('/:id', updateDailyFoodRecord)
router.delete('/:id', deleteDailyFoodRecord)

export default router
