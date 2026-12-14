import mongoose from 'mongoose'
import InventoryItem from '../inventory/models/InventoryItem.js'
import StockMovement from '../stock/models/StockMovement.js'
import { recordMovement } from '../stock/stockLog.js'
import Recipe from './models/Recipe.js'
import { validateRecipe } from './recipeValidation.js'
import { checkAvailability, costPerPortion, planFefoDeduction, recommendRecipes } from './recipeService.js'

const serialize = (r) => {
  const s = r.toObject ? r.toObject() : r
  return {
    id: s._id.toString(), name: s.name, defaultPortions: s.defaultPortions,
    ingredients: s.ingredients.map(({ name, quantityPerPortion, unit }) => ({ name, quantityPerPortion, unit })),
  }
}
const badId = (res) => res.status(400).json({ message: 'Invalid recipe ID.' })
const invalid = (res, errors) => res.status(400).json({ message: 'Please correct the highlighted fields.', errors })

export function createRecipesController({ RecipeModel = Recipe, InventoryModel = InventoryItem, MovementModel = null, clock = () => new Date() } = {}) {
  const guard = (fn) => async (req, res, next) => { try { return await fn(req, res) } catch (e) { return next(e) } }
  const portionsOf = (body, recipe) => (body?.portions === undefined ? recipe.defaultPortions : body.portions)
  const validPortions = (p) => typeof p === 'number' && Number.isFinite(p) && p > 0

  const list = guard(async (req, res) => {
    const recipes = await RecipeModel.find({ owner: req.userId })
    return res.status(200).json({ recipes: recipes.map(serialize).sort((a, b) => a.name.localeCompare(b.name)) })
  })

  const create = guard(async (req, res) => {
    const { errors, value } = validateRecipe(req.body)
    if (Object.keys(errors).length) return invalid(res, errors)
    return res.status(201).json({ recipe: serialize(await RecipeModel.create({ ...value, owner: req.userId })) })
  })

  const update = guard(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return badId(res)
    const { errors, value } = validateRecipe(req.body)
    if (Object.keys(errors).length) return invalid(res, errors)
    const recipe = await RecipeModel.findOneAndUpdate({ _id: req.params.id, owner: req.userId }, value, { new: true, runValidators: true })
    return recipe ? res.status(200).json({ recipe: serialize(recipe) }) : res.status(404).json({ message: 'Recipe not found.' })
  })

  const remove = guard(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return badId(res)
    const result = await RecipeModel.deleteOne({ _id: req.params.id, owner: req.userId })
    return result.deletedCount ? res.status(200).json({ message: 'Recipe deleted.' }) : res.status(404).json({ message: 'Recipe not found.' })
  })

  const recommendations = guard(async (req, res) => {
    const [recipes, items] = await Promise.all([RecipeModel.find({ owner: req.userId }), InventoryModel.find({ owner: req.userId })])
    const plain = (x) => (x.toObject ? x.toObject() : x)
    return res.status(200).json({ recommendations: recommendRecipes({ recipes: recipes.map(plain), items: items.map(plain), now: clock() }) })
  })

  async function load(req, res) {
    if (!mongoose.isValidObjectId(req.params.id)) { badId(res); return null }
    const portions = portionsOf(req.body, { defaultPortions: undefined })
    const recipe = await RecipeModel.findOne({ _id: req.params.id, owner: req.userId })
    if (!recipe) { res.status(404).json({ message: 'Recipe not found.' }); return null }
    const plainRecipe = recipe.toObject ? recipe.toObject() : recipe
    const p = portions === undefined ? plainRecipe.defaultPortions : portions
    if (!validPortions(p)) { invalid(res, { portions: 'Portions must be greater than zero.' }); return null }
    const items = (await InventoryModel.find({ owner: req.userId })).map((i) => (i.toObject ? i.toObject() : i))
    return { recipe: plainRecipe, portions: p, items }
  }

  const check = guard(async (req, res) => {
    const ctx = await load(req, res)
    if (!ctx) return undefined
    const now = clock()
    const availability = checkAvailability(ctx.recipe, ctx.portions, ctx.items, now)
    const cost = costPerPortion(ctx.recipe, ctx.items, now)
    return res.status(200).json({ check: { portions: ctx.portions, ...availability, costPerPortion: cost.perPortion, costComplete: cost.complete, totalCost: Math.round(cost.perPortion * ctx.portions * 100) / 100 } })
  })

  /** Confirms preparation: refuses on any shortage, otherwise deducts stock first-expiry-first-out. */
  const prepare = guard(async (req, res) => {
    const ctx = await load(req, res)
    if (!ctx) return undefined
    const now = clock()
    const availability = checkAvailability(ctx.recipe, ctx.portions, ctx.items, now)
    if (!availability.ok) return res.status(409).json({ message: 'Not enough stock to prepare this recipe.', check: availability })

    const deductions = []
    for (const row of availability.rows) {
      const plan = planFefoDeduction(ctx.items, { name: row.name, unit: row.unit, quantity: row.required }, now)
      for (const t of plan.takes) {
        if (t.remaining <= 0) await InventoryModel.deleteOne({ _id: t.id, owner: req.userId })
        else await InventoryModel.updateOne({ _id: t.id, owner: req.userId }, { $set: { quantity: t.remaining } })
        await recordMovement(MovementModel, { owner: req.userId, type: 'usage', itemName: row.name, unit: row.unit, quantity: -t.take, note: `Used in ${ctx.recipe.name} (${ctx.portions} portions)` })
        deductions.push({ ingredient: row.name, unit: row.unit, batchId: t.id, taken: t.take, remaining: t.remaining })
      }
    }
    return res.status(200).json({ message: 'Preparation confirmed and stock deducted.', deductions })
  })

  return { list, create, update, remove, recommendations, check, prepare }
}

const c = createRecipesController({ MovementModel: StockMovement })
export const recipesHandlers = c
