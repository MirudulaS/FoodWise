import { Router } from 'express'
import { requireAuth } from '../../middleware/requireAuth.js'
import { getCurrentUser, login, register } from './authController.js'

const router = Router()

router.post('/register', register)
router.post('/login', login)
router.get('/me', requireAuth, getCurrentUser)

export default router
