import { useEffect, useState } from 'react'
import {
  getCurrentUser,
  loginAccount,
  registerAccount,
} from './authApi'
import AuthenticatedApp from '../../app/AuthenticatedApp'

const TOKEN_KEY = 'foodwise_access_token'
const MAX_PASSWORD_BYTES = 72

function passwordByteLength(password) {
  return new TextEncoder().encode(password).length
}

export default function AuthPage() {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY))
  const [user, setUser] = useState(null)
  const [profileLoading, setProfileLoading] = useState(Boolean(token))
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  useEffect(() => {
    if (!token) {
      setProfileLoading(false)
      return undefined
    }

    let active = true
    setProfileLoading(true)
    getCurrentUser(token)
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser)
      })
      .catch((error) => {
        if (!active) return
        sessionStorage.removeItem(TOKEN_KEY)
        setToken(null)
        setUser(null)
        setApiError(error.message)
      })
      .finally(() => {
        if (active) setProfileLoading(false)
      })

    return () => {
      active = false
    }
  }, [token])

  function updateForm(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setFieldErrors((current) => ({ ...current, [name]: '' }))
    setApiError('')
  }

  function validateForm() {
    const errors = {}
    if (mode === 'register' && !form.name.trim()) {
      errors.name = 'Enter your name.'
    } else if (mode === 'register' && form.name.trim().length > 80) {
      errors.name = 'Name must be 80 characters or fewer.'
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errors.email = 'Enter a valid email address.'
    }
    if (mode === 'register' && form.password.length < 8) {
      errors.password = 'Password must be at least 8 characters.'
    } else if (passwordByteLength(form.password) > MAX_PASSWORD_BYTES) {
      errors.password = 'Password cannot exceed 72 UTF-8 bytes.'
    }
    if (mode === 'login' && !form.password) {
      errors.password = 'Enter your password.'
    }
    if (mode === 'register' && form.confirmPassword !== form.password) {
      errors.confirmPassword = 'Passwords do not match.'
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  async function submitForm(event) {
    event.preventDefault()
    setApiError('')
    setStatusMessage('')
    if (!validateForm()) return

    setSubmitting(true)
    try {
      if (mode === 'register') {
        const result = await registerAccount(form)
        setStatusMessage(result.message)
        setForm((current) => ({
          ...current,
          password: '',
          confirmPassword: '',
        }))
        setMode('login')
      } else {
        const result = await loginAccount(form)
        sessionStorage.setItem(TOKEN_KEY, result.token)
        setUser(result.user)
        setToken(result.token)
        setForm((current) => ({
          ...current,
          password: '',
          confirmPassword: '',
        }))
      }
    } catch (error) {
      setApiError(error.message)
      setFieldErrors(error.fields || {})
    } finally {
      setSubmitting(false)
    }
  }

  function switchMode(nextMode) {
    setMode(nextMode)
    setFieldErrors({})
    setApiError('')
    setStatusMessage('')
  }

  function signOut() {
    sessionStorage.removeItem(TOKEN_KEY)
    setToken(null)
    setUser(null)
    setMode('login')
    setApiError('')
    setStatusMessage('You have signed out.')
  }

  if (profileLoading) {
    return (
      <main className="auth-page">
        <section className="auth-card auth-loading" aria-live="polite">
          <span className="loading-spinner" aria-hidden="true" />
          <p>Loading your account…</p>
        </section>
      </main>
    )
  }

  if (token && user) {
    return (
      <AuthenticatedApp token={token} onSignOut={signOut} user={user} />
    )
  }

  const registering = mode === 'register'

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <Brand />
        <p className="auth-eyebrow">A little more mindful, every day</p>
        <h1 id="auth-title">{registering ? 'Create your account' : 'Welcome back'}</h1>
        <p className="auth-description">
          {registering
            ? 'Start making thoughtful choices around the food you keep.'
            : 'Sign in to continue to your FoodWise account.'}
        </p>

        <div className="auth-tabs" role="tablist" aria-label="Account access">
          <button
            aria-selected={!registering}
            className={!registering ? 'auth-tab active' : 'auth-tab'}
            onClick={() => switchMode('login')}
            role="tab"
            type="button"
          >
            Sign in
          </button>
          <button
            aria-selected={registering}
            className={registering ? 'auth-tab active' : 'auth-tab'}
            onClick={() => switchMode('register')}
            role="tab"
            type="button"
          >
            Create account
          </button>
        </div>

        {statusMessage && (
          <p className="form-notice" role="status">{statusMessage}</p>
        )}
        {apiError && (
          <p className="form-error form-error-summary" role="alert">{apiError}</p>
        )}

        <form className="auth-form" onSubmit={submitForm} noValidate>
          {registering && (
            <FormField
              autoComplete="name"
              error={fieldErrors.name}
              label="Your name"
              name="name"
              onChange={updateForm}
              placeholder="e.g. Alex Green"
              value={form.name}
            />
          )}
          <FormField
            autoComplete="email"
            error={fieldErrors.email}
            label="Email address"
            name="email"
            onChange={updateForm}
            placeholder="you@example.com"
            type="email"
            value={form.email}
          />
          <FormField
            autoComplete={registering ? 'new-password' : 'current-password'}
            error={fieldErrors.password}
            label="Password"
            name="password"
            onChange={updateForm}
            placeholder={registering ? 'At least 8 characters' : 'Enter your password'}
            type="password"
            value={form.password}
          />
          {registering && (
            <FormField
              autoComplete="new-password"
              error={fieldErrors.confirmPassword}
              label="Confirm password"
              name="confirmPassword"
              onChange={updateForm}
              placeholder="Enter your password again"
              type="password"
              value={form.confirmPassword}
            />
          )}
          <button className="button button-primary" disabled={submitting} type="submit">
            {submitting
              ? 'Please wait…'
              : registering
                ? 'Create account'
                : 'Sign in'}
          </button>
        </form>

        <p className="auth-footnote">
          Your account helps keep your food decisions personal and secure.
        </p>
      </section>
    </main>
  )
}

function Brand() {
  return (
    <div className="brand-mark" aria-label="FoodWise">
      <span className="brand-icon" aria-hidden="true">F</span>
      <span>FoodWise</span>
    </div>
  )
}

function FormField({
  autoComplete,
  error,
  label,
  name,
  onChange,
  placeholder,
  type = 'text',
  value,
}) {
  const errorId = `${name}-error`

  return (
    <div className="form-field">
      <label htmlFor={name}>{label}</label>
      <input
        aria-describedby={error ? errorId : undefined}
        aria-invalid={Boolean(error)}
        autoComplete={autoComplete}
        id={name}
        name={name}
        onChange={onChange}
        placeholder={placeholder}
        type={type}
        value={value}
      />
      {error && <span className="form-error" id={errorId}>{error}</span>}
    </div>
  )
}
