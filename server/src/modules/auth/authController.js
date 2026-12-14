import User from './models/User.js'
import {
  createAccessToken,
  hashPassword,
  verifyPassword,
} from './authService.js'
import { validateLogin, validateRegistration } from './authValidation.js'

const dummyPasswordHash = hashPassword('not-a-real-foodwise-account-password')

export function createAuthController({
  UserModel = User,
  passwordHasher = hashPassword,
  passwordVerifier = verifyPassword,
  tokenCreator = createAccessToken,
} = {}) {
  function publicUser(user) {
    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    }
  }

  async function register(req, res, next) {
    const { errors, value } = validateRegistration(req.body)
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please correct the highlighted fields.', errors })
    }

    try {
      const passwordHash = await passwordHasher(value.password)
      const user = await UserModel.create({
        name: value.name,
        email: value.email,
        passwordHash,
      })

      return res.status(201).json({
        message: 'Account created. You can now sign in.',
        user: publicUser(user),
      })
    } catch (error) {
      if (error.code === 11000 && error.keyPattern?.email) {
        return res.status(409).json({
          message: 'An account with this email already exists.',
          errors: { email: 'This email is already registered.' },
        })
      }

      return next(error)
    }
  }

  async function login(req, res, next) {
    const { errors, value } = validateLogin(req.body)
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please correct the highlighted fields.', errors })
    }

    try {
      const [user, fallbackHash] = await Promise.all([
        UserModel.findOne({ email: value.email }).select('+passwordHash'),
        dummyPasswordHash,
      ])
      const passwordMatches = await passwordVerifier(
        value.password,
        user?.passwordHash ?? fallbackHash,
      )
      if (!user || !passwordMatches) {
        return res.status(401).json({ message: 'Email or password is incorrect.' })
      }

      return res.status(200).json({
        token: tokenCreator(user._id),
        user: publicUser(user),
      })
    } catch (error) {
      return next(error)
    }
  }

  async function getCurrentUser(req, res, next) {
    try {
      const user = await UserModel.findById(req.userId)
      if (!user) {
        return res.status(404).json({ message: 'This account could not be found.' })
      }

      return res.status(200).json({ user: publicUser(user) })
    } catch (error) {
      return next(error)
    }
  }

  return { register, login, getCurrentUser }
}

const authController = createAuthController()

export const register = authController.register
export const login = authController.login
export const getCurrentUser = authController.getCurrentUser
