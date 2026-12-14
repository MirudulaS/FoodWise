import { Router } from 'express'
import { requireAuth } from '../../middleware/requireAuth.js'
import { dashboardHandlers as h } from './dashboardController.js'

const router = Router()
router.use(requireAuth)
router.get('/overview', h.overview)
router.get('/ledger', h.ledger)
router.get('/analytics', h.analytics)
router.get('/actions', h.actions)

export default router
