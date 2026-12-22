// React Imports
import { useEffect, useRef } from 'react'

// Hook Imports
import { useIntersection } from './useIntersection'

/**
 * Marks a section as the current one in the header while it crosses the middle of
 * the screen. A percentage-visible threshold never fires for sections taller than
 * the viewport, which on a phone is most of them.
 */
export const useSectionInView = <T extends HTMLElement>() => {
  // Refs
  const ref = useRef<T>(null)
  const skipFirst = useRef(true)

  // Hooks
  const { updateIntersections } = useIntersection()

  useEffect(() => {
    if (!ref.current) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        // The observer reports once on mount, before anyone has scrolled
        if (skipFirst.current && !entry.isIntersecting) {
          skipFirst.current = false

          return
        }

        skipFirst.current = false
        updateIntersections({ [entry.target.id]: entry.isIntersecting })
      },
      { rootMargin: '-45% 0px -45% 0px' }
    )

    observer.observe(ref.current)

    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return ref
}
