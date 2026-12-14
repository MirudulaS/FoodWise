import { useCallback, useEffect, useState } from 'react'

/** Runs a memoised loader on mount and exposes reload(). */
export default function useLoad(loader) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const reload = useCallback(() => loader().then((d) => { setData(d); setError('') }).catch((e) => setError(e.message)), [loader])
  useEffect(() => { reload() }, [reload])
  return { data, error, reload }
}
