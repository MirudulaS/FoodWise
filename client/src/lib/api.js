const base = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

/** Small authenticated JSON client shared by the newer pages. */
export async function api(path, token, { method = 'GET', body } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(result.message || (response.status === 404
      ? 'Service not found. Restart the backend server so it loads the latest routes.'
      : 'The request could not be completed.'))
    error.fields = result.errors || {}
    throw error
  }
  return result
}
