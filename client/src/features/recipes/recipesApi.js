const apiBaseUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

async function request(path, token, options = {}) {
  const headers = new Headers(options.headers)
  headers.set('Authorization', `Bearer ${token}`)
  if (options.body) headers.set('Content-Type', 'application/json')
  const response = await fetch(`${apiBaseUrl}/recipes${path}`, { ...options, headers })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    const fallback = response.status === 404
      ? 'Recipes service not found. Restart the backend server (npm start in /server) so it loads the new routes.'
      : 'The request could not be completed.'
    const error = new Error(result.message || fallback)
    error.fields = result.errors || {}
    error.check = result.check
    throw error
  }
  return result
}
const send = (method, body) => ({ method, body: JSON.stringify(body) })

export const getRecipes = (t) => request('', t)
export const getRecommendations = (t) => request('/recommendations', t)
export const createRecipe = (t, r) => request('', t, send('POST', r))
export const updateRecipe = (t, id, r) => request(`/${id}`, t, send('PUT', r))
export const deleteRecipe = (t, id) => request(`/${id}`, t, { method: 'DELETE' })
export const checkRecipe = (t, id, portions) => request(`/${id}/check`, t, send('POST', { portions }))
export const prepareRecipe = (t, id, portions) => request(`/${id}/prepare`, t, send('POST', { portions }))
