import { verifyAccessToken } from '../modules/auth/authService.js'

export function requireAuth(req, res, next) {
  const authorization = req.get('authorization')
  const [scheme, token] = authorization?.split(' ') ?? []

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'A valid bearer token is required.' })
  }

  try {
    const payload = verifyAccessToken(token)
    if (typeof payload.sub !== 'string' || !payload.sub) {
      return res.status(401).json({ message: 'The access token is invalid.' })
    }

    req.userId = payload.sub
    return next()
  } catch (error) {
    if (error.name === 'TokenExpiredError' || error.name === 'JsonWebTokenError') {
      return res.status(401).json({ message: 'The access token is invalid or expired.' })
    }

    return next(error)
  }
}
