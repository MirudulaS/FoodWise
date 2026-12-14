import 'dotenv/config'
import mongoose from 'mongoose'
import User from './modules/auth/models/User.js'
import InventoryItem from './modules/inventory/models/InventoryItem.js'
import StockMovement from './modules/stock/models/StockMovement.js'
import StockThreshold from './modules/stock/models/StockThreshold.js'
import Recipe from './modules/recipes/models/Recipe.js'
import DailyFoodRecord from './modules/records/models/DailyFoodRecord.js'
import { hashPassword } from './modules/auth/authService.js'

// Demo data for screenshots and demos: `npm run seed` (needs MONGODB_URI).
const EMAIL = 'demo@foodwise.app'
const PASSWORD = 'Demo@12345'
const DAY = 86400000
const iso = (offset) => new Date(Math.floor(Date.now() / DAY) * DAY + offset * DAY)

await mongoose.connect(process.env.MONGODB_URI)
await User.deleteOne({ email: EMAIL })
const user = await User.create({ name: 'Demo Canteen', email: EMAIL, passwordHash: await hashPassword(PASSWORD) })

const stock = [
  ['Baby spinach', 'Produce', 5, 'kg', -4, 2, 90], ['Rice', 'Grains & bakery', 20, 'kg', -30, 180, 55],
  ['Tomatoes', 'Produce', 8, 'kg', -3, 5, 40], ['Paneer', 'Dairy', 4, 'kg', -6, 1, 320], ['Milk', 'Dairy', 12, 'litre', -9, -1, 56],
  ['Lentils', 'Pantry', 15, 'kg', -20, 240, 110], ['Onion', 'Produce', 5, 'kg', -5, 20, 32],
]
await InventoryItem.insertMany(stock.map(([name, category, quantity, unit, bought, expires, unitCost]) => (
  { owner: user._id, name, category, quantity, unit, unitCost, purchaseDate: iso(bought), expiryDate: iso(expires) })))

await Recipe.insertMany([
  { owner: user._id, name: 'Paneer Pulao', defaultPortions: 100, ingredients: [
    { name: 'Rice', quantityPerPortion: 0.15, unit: 'kg' }, { name: 'Paneer', quantityPerPortion: 0.08, unit: 'kg' }, { name: 'Onion', quantityPerPortion: 0.03, unit: 'kg' }] },
  { owner: user._id, name: 'Tomato Rice', defaultPortions: 40, ingredients: [
    { name: 'Rice', quantityPerPortion: 0.15, unit: 'kg' }, { name: 'Tomatoes', quantityPerPortion: 0.1, unit: 'kg' }] },
])

await StockThreshold.insertMany([['Rice', 25], ['Paneer', 6], ['Onion', 3]].map(([name, minimum]) => (
  { owner: user._id, name, nameKey: name.toLowerCase(), unit: 'kg', minimum })))

const logs = stock.map(([name, , quantity, unit, bought]) => (
  { owner: user._id, type: 'addition', itemName: name, unit, quantity, note: 'New batch added', createdAt: iso(bought), updatedAt: iso(bought) }))
for (const d of [3, 7, 12, 18, 24]) {
  logs.push({ owner: user._id, type: 'usage', itemName: 'Rice', unit: 'kg', quantity: -(10 + (d % 4)), note: 'Used in Tomato Rice (40 portions)', createdAt: iso(-d), updatedAt: iso(-d) })
  logs.push({ owner: user._id, type: 'usage', itemName: 'Tomatoes', unit: 'kg', quantity: -4, note: 'Used in Tomato Rice (40 portions)', createdAt: iso(-d), updatedAt: iso(-d) })
}
await StockMovement.insertMany(logs, { timestamps: false })

const meals = [['Vegetable curry', 25, 0.1], ['Tomato rice', 35, 0.22], ['Paneer pulao', 30, 0.06]]
const records = []
for (let d = 29; d >= 1; d--) {
  meals.forEach(([mealName, base, wasteShare], i) => {
    const wave = Math.sin((d + i * 3) / 2) * 3
    const prepared = Math.round(base + 4 + wave / 2)
    const wasted = Math.round(prepared * wasteShare)
    const donated = Math.floor(wasted * 0.3)
    const repurposed = Math.floor(wasted * 0.2)
    const consumed = Math.max(0, Math.min(prepared - wasted, Math.round(base + wave - (d > 14 ? 0 : -2))))
    records.push({ owner: user._id, mealName, mealKey: mealName.toLowerCase(), date: iso(-d), unit: 'meals', preparedQuantity: prepared, consumedQuantity: consumed, wastedQuantity: wasted - donated - repurposed, donatedQuantity: donated, repurposedQuantity: repurposed, mealSlot: ['lunch', 'lunch', 'dinner'][i] })
  })
}
await DailyFoodRecord.insertMany(records)
console.log(`Seeded ${stock.length} items, 2 recipes, 3 minimum levels, ${logs.length} stock movements and ${records.length} records.\nSign in: ${EMAIL} / ${PASSWORD}`)
await mongoose.disconnect()
