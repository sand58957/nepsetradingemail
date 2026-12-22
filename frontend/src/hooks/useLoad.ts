// React Imports
import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Loads data when the screen opens and says whether it is loading or failed.
 * A 401 is not a failure here: the API client is already sending the person to the login page.
 * Give it a `key` to load again whenever that changes. The old data stays until the new arrives.
 */
const useLoad = <T>(load: () => Promise<T | null | undefined>, key?: string) => {
  // States
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  // Refs
  const loadRef = useRef(load)
  const latestRun = useRef(0)

  const reload = useCallback(async () => {
    const run = ++latestRun.current

    setLoading(true)
    setFailed(false)

    try {
      const result = await loadRef.current()

      if (run !== latestRun.current) return

      if (result) setData(result)
      else setFailed(true)

      setLoading(false)
    } catch (error: any) {
      if (run !== latestRun.current || error?.response?.status === 401) return

      setFailed(true)
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    const runs = latestRun

    reload()

    return () => {
      runs.current++
    }
  }, [reload, key])

  return { data, setData, loading, failed, reload }
}

export default useLoad
