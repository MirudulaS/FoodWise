const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 8
const MAX_PASSWORD_BYTES = 72

export function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : ''
}

export function validateRegistration(input = {}) {
  const errors = {}
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  const email = normalizeEmail(input.email)
  const password = typeof input.password === 'string' ? input.password : ''
  const confirmPassword =
    typeof input.confirmPassword === 'string' ? input.confirmPassword : ''

  if (!name || name.length > 80) {
    errors.name = 'Enter a name between 1 and 80 characters.'
  }
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    errors.email = 'Enter a valid email address.'
  }
  if (
    password.length < MIN_PASSWORD_LENGTH ||
    Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES
  ) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters and no more than ${MAX_PASSWORD_BYTES} UTF-8 bytes.`
  }
  if (confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.'
  }

  return {
    errors,
    value: { name, email, password },
  }
}

export function validateLogin(input = {}) {
  const errors = {}
  const email = normalizeEmail(input.email)
  const password = typeof input.password === 'string' ? input.password : ''

  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    errors.email = 'Enter a valid email address.'
  }
  if (!password || Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    errors.password = password
      ? `Password cannot exceed ${MAX_PASSWORD_BYTES} UTF-8 bytes.`
      : 'Enter your password.'
  }

  return {
    errors,
    value: { email, password },
  }
}
