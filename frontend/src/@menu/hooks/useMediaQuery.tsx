'use client'

// React Imports
import { useCallback, useSyncExternalStore } from 'react'

/**
 * Follows the media query itself. The old version read it once and then waited for
 * window `resize` events, so a page opened in a tab that was still being sized could
 * stay on the phone layout.
 */
const useMediaQuery = (breakpoint?: string): boolean => {
  const query = breakpoint && breakpoint !== 'always' ? `(max-width: ${breakpoint})` : null

  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!query) return () => {}

      const media = window.matchMedia(query)

      media.addEventListener('change', onChange)

      return () => media.removeEventListener('change', onChange)
    },
    [query]
  )

  return useSyncExternalStore(
    subscribe,
    () => (query ? window.matchMedia(query).matches : breakpoint === 'always'),
    () => breakpoint === 'always'
  )
}

export default useMediaQuery
