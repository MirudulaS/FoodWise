import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

const SALT_ROUNDS = 12

function getJwtSecret() {
  const secret = process.env.JWT_SECRET

  if (!secret || secret.length < 32) {
    const error = new Error('JWT_SECRET must be set to at least 32 characters.')
    error.status = 500
    throw error
  }

  return secret
}

export function hashPassword(password) {
  return bcrypt.hash(password, SALT_ROUNDS)
}

export function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash)
}

export function createAccessToken(userId) {
  return jwt.sign({}, getJwtSecret(), {
    subject: userId.toString(),
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    algorithm: 'HS256',
  })
}

export function verifyAccessToken(token) {
  return jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] })
}
