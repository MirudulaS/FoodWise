export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error)
  }

  const status = error.status || (error.type === 'entity.parse.failed' ? 400 : 500)
  const message =
    status === 400 ? 'Request body must contain valid JSON.' : 'An unexpected server error occurred.'

  if (status >= 500) {
    console.error('Request failed:', error.message)
  }

  return res.status(status).json({ message })
}
