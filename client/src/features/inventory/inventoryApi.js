const apiBaseUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

async function request(path, token, options = {}) {
  const headers = new Headers(options.headers)
  headers.set('Authorization', `Bearer ${token}`)
  if (options.body) headers.set('Content-Type', 'application/json')

  const response = await fetch(`${apiBaseUrl}/inventory${path}`, {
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

export function getInventory(token) {
  return Promise.all([
    request('', token),
    request('/summary', token),
  ]).then(([inventory, summary]) => ({
    items: inventory.items,
    summary,
  }))
}

export function createInventoryItem(token, item) {
  return request('', token, {
    method: 'POST',
    body: JSON.stringify(item),
  })
}

export function updateInventoryItem(token, id, item) {
  return request(`/${encodeURIComponent(id)}`, token, {
    method: 'PUT',
    body: JSON.stringify(item),
  })
}

export function deleteInventoryItem(token, id) {
  return request(`/${encodeURIComponent(id)}`, token, { method: 'DELETE' })
}
