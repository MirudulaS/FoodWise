import 'dotenv/config'
import app from './app.js'
import { connectDatabase } from './config/database.js'

const port = process.env.PORT || 5000

async function startServer() {
  await connectDatabase()

  app.listen(port, () => {
    console.log(`FoodWise server listening on http://localhost:${port}`)
  })
}

startServer().catch((error) => {
  console.error('Unable to start the server:', error.message)
  process.exit(1)
})
