import { Router } from 'express'
import { requireAuth } from '../../middleware/requireAuth.js'
import { stockHandlers as h } from './stockController.js'

const router = Router()
router.use(requireAuth)
router.get('/movements', h.movements)
router.get('/alerts', h.alerts)
router.get('/thresholds', h.thresholds)
router.put('/thresholds', h.setThreshold)
router.delete('/thresholds/:id', h.removeThreshold)

export default router
