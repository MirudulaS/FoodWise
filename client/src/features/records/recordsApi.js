const apiBaseUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

async function request(path, token, options = {}) {
  const headers = new Headers(options.headers)
  headers.set('Authorization', `Bearer ${token}`)
  if (options.body) headers.set('Content-Type', 'application/json')

  const response = await fetch(`${apiBaseUrl}/records${path}`, {
    ...options,
    headers,
  })
  const result = await response.json().catch(() => ({}))

  if (!response.ok) {
    const error = new Error(result.message || 'The request could not be completed.')
    error.fields = result.errors || {}
    throw error
  }

  return result
}

export function getDailyRecords(token) {
  return request('', token)
}

export function createDailyRecord(token, record) {
  return request('', token, {
    method: 'POST',
    body: JSON.stringify(record),
  })
}

export function updateDailyRecord(token, id, record) {
  return request(`/${encodeURIComponent(id)}`, token, {
    method: 'PUT',
    body: JSON.stringify(record),
  })
}

export function deleteDailyRecord(token, id) {
  return request(`/${encodeURIComponent(id)}`, token, { method: 'DELETE' })
}

export function estimateDemand(token, input) {
  return request('/estimate', token, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
