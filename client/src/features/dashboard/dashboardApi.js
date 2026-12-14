const apiBaseUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

export async function getOverview(token) {
  const response = await fetch(`${apiBaseUrl}/dashboard/overview`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.message || 'The overview could not be loaded.')
  return result.overview
}
