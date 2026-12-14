import assert from 'node:assert/strict'
import test from 'node:test'
import { createAuthController } from './authController.js'
import {
  createAccessToken,
  hashPassword,
  verifyAccessToken,
  verifyPassword,
} from './authService.js'
import { validateLogin, validateRegistration } from './authValidation.js'
import { requireAuth } from '../../middleware/requireAuth.js'
import User from './models/User.js'

process.env.JWT_SECRET = 'test-only-jwt-secret-with-at-least-32-characters'
process.env.JWT_EXPIRES_IN = '1h'

const userRecord = {
  _id: { toString: () => 'user-123' },
  name: 'Taylor Food',
  email: 'taylor@example.com',
  passwordHash: 'stored-hash',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
}

function createResponse() {
  return {
    statusCode: undefined,
    body: undefined,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

test('registration validation normalizes email and checks confirmation', () => {
  const valid = validateRegistration({
    name: ' Taylor ',
    email: ' Taylor@Example.com ',
    password: 'secure-password',
    confirmPassword: 'secure-password',
  })

  assert.deepEqual(valid.errors, {})
  assert.equal(valid.value.name, 'Taylor')
  assert.equal(valid.value.email, 'taylor@example.com')

  const invalid = validateRegistration({
    name: '',
    email: 'not-an-email',
    password: 'short',
    confirmPassword: 'different',
  })
  assert.deepEqual(Object.keys(invalid.errors).sort(), [
    'confirmPassword',
    'email',
    'name',
    'password',
  ])

  const maxBytePassword = '😀'.repeat(18)
  assert.equal(
    validateRegistration({
      name: 'Taylor',
      email: 'taylor@example.com',
      password: maxBytePassword,
      confirmPassword: maxBytePassword,
    }).errors.password,
    undefined,
  )
  assert.ok(
    validateRegistration({
      name: 'Taylor',
      email: 'taylor@example.com',
      password: `${maxBytePassword}😀`,
      confirmPassword: `${maxBytePassword}😀`,
    }).errors.password,
  )
})

test('user schema normalizes unique emails and hides password hashes by default', () => {
  const email = User.schema.path('email')
  const passwordHash = User.schema.path('passwordHash')

  assert.equal(email.options.lowercase, true)
  assert.equal(email.options.unique, true)
  assert.equal(passwordHash.options.select, false)
  assert.equal(User.schema.options.timestamps, true)
})

test('passwords are stored as bcrypt hashes and can be verified', async () => {
  const hash = await hashPassword('correct-horse-battery-staple')

  assert.notEqual(hash, 'correct-horse-battery-staple')
  assert.equal(await verifyPassword('correct-horse-battery-staple', hash), true)
  assert.equal(await verifyPassword('different-password', hash), false)
})

test('registration stores a hash and omits it from the response', async () => {
  let created
  const controller = createAuthController({
    UserModel: {
      create: async (document) => {
        created = document
        return userRecord
      },
    },
    passwordHasher: async (password) => `hashed:${password}`,
  })
  const response = createResponse()

  await controller.register(
    {
      body: {
        name: 'Taylor Food',
        email: 'TAYLOR@example.com',
        password: 'secure-password',
        confirmPassword: 'secure-password',
      },
    },
    response,
    assert.fail,
  )

  assert.equal(response.statusCode, 201)
  assert.equal(created.email, 'taylor@example.com')
  assert.equal(created.passwordHash, 'hashed:secure-password')
  assert.equal('password' in created, false)
  assert.equal('passwordHash' in response.body.user, false)
})

test('duplicate registration returns conflict', async () => {
  const controller = createAuthController({
    UserModel: {
      create: async () => {
        const error = new Error('duplicate key')
        error.code = 11000
        error.keyPattern = { email: 1 }
        throw error
      },
    },
    passwordHasher: async () => 'hashed',
  })
  const response = createResponse()

  await controller.register(
    {
      body: {
        name: 'Taylor Food',
        email: 'taylor@example.com',
        password: 'secure-password',
        confirmPassword: 'secure-password',
      },
    },
    response,
    assert.fail,
  )

  assert.equal(response.statusCode, 409)
})

test('login normalizes email and returns a JWT only for a valid password', async () => {
  let query
  let selected
  const controller = createAuthController({
    UserModel: {
      findOne: (criteria) => {
        query = criteria
        return {
          select: async (field) => {
            selected = field
            return userRecord
          },
        }
      },
    },
    passwordVerifier: async (password, hash) => password === 'correct-password' && hash === 'stored-hash',
    tokenCreator: (id) => `signed:${id}`,
  })
  const response = createResponse()

  await controller.login(
    { body: { email: 'TAYLOR@example.com', password: 'correct-password' } },
    response,
    assert.fail,
  )

  assert.deepEqual(query, { email: 'taylor@example.com' })
  assert.equal(selected, '+passwordHash')
  assert.equal(response.statusCode, 200)
  assert.equal(response.body.token, 'signed:user-123')
  assert.equal('passwordHash' in response.body.user, false)
})

test('login rejects an incorrect password with a generic unauthorized response', async () => {
  const controller = createAuthController({
    UserModel: {
      findOne: () => ({ select: async () => userRecord }),
    },
    passwordVerifier: async () => false,
  })
  const response = createResponse()

  await controller.login(
    { body: { email: 'taylor@example.com', password: 'incorrect' } },
    response,
    assert.fail,
  )

  assert.equal(response.statusCode, 401)
  assert.equal(response.body.message, 'Email or password is incorrect.')
})

test('login performs a password comparison even when no account exists', async () => {
  let comparedHash
  const controller = createAuthController({
    UserModel: {
      findOne: () => ({ select: async () => null }),
    },
    passwordVerifier: async (_password, passwordHash) => {
      comparedHash = passwordHash
      return false
    },
  })
  const response = createResponse()

  await controller.login(
    { body: { email: 'missing@example.com', password: 'secure-password' } },
    response,
    assert.fail,
  )

  assert.equal(response.statusCode, 401)
  assert.equal(typeof comparedHash, 'string')
  assert.ok(comparedHash.startsWith('$2'))
})

test('login rejects invalid input before querying users', async () => {
  const result = validateLogin({ email: 'bad', password: '' })
  assert.deepEqual(Object.keys(result.errors).sort(), ['email', 'password'])
})

test('auth middleware verifies bearer tokens and attaches only the user id', () => {
  const accessToken = createAccessToken('user-123')
  const request = { get: () => `Bearer ${accessToken}` }
  const response = createResponse()
  let proceeded = false

  requireAuth(request, response, () => {
    proceeded = true
  })

  assert.equal(proceeded, true)
  assert.equal(request.userId, 'user-123')
  assert.equal('passwordHash' in request, false)
  assert.equal(verifyAccessToken(accessToken).sub, 'user-123')
})

test('auth middleware rejects missing and invalid bearer tokens', () => {
  for (const authorization of [undefined, 'Basic abc', 'Bearer invalid']) {
    const response = createResponse()
    requireAuth(
      { get: () => authorization },
      response,
      assert.fail,
    )
    assert.equal(response.statusCode, 401)
  }
})

test('current-user response excludes password hashes', async () => {
  const controller = createAuthController({
    UserModel: { findById: async () => userRecord },
  })
  const response = createResponse()

  await controller.getCurrentUser({ userId: 'user-123' }, response, assert.fail)

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.user.id, 'user-123')
  assert.equal('passwordHash' in response.body.user, false)
})
