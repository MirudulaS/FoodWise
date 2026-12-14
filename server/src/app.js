import cors from 'cors'
import express from 'express'
import { errorHandler } from './middleware/errorHandler.js'
import authRoutes from './modules/auth/authRoutes.js'
import dashboardRoutes from './modules/dashboard/dashboardRoutes.js'
import inventoryRoutes from './modules/inventory/inventoryRoutes.js'
import stockRoutes from './modules/stock/stockRoutes.js'
import recipesRoutes from './modules/recipes/recipesRoutes.js'
import recordsRoutes from './modules/records/recordsRoutes.js'
import healthRoutes from './routes/healthRoutes.js'

const app = express()

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
}))
app.use(express.json())
app.use('/api/health', healthRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/inventory', inventoryRoutes)
app.use('/api/records', recordsRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/recipes', recipesRoutes)
app.use('/api/stock', stockRoutes)
app.use(errorHandler)

export default app
