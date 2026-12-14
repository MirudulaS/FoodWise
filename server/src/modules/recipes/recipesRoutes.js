import { Router } from 'express'
import { requireAuth } from '../../middleware/requireAuth.js'
import { recipesHandlers as h } from './recipesController.js'

const router = Router()
router.use(requireAuth)
router.get('/recommendations', h.recommendations)
router.get('/', h.list)
router.post('/', h.create)
router.put('/:id', h.update)
router.delete('/:id', h.remove)
router.post('/:id/check', h.check)
router.post('/:id/prepare', h.prepare)

export default router
