// React Imports
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

// Third-party Imports
import classnames from 'classnames'

// Styles Imports
import styles from './home.module.css'

type Props = {
  children: ReactNode
  label: string
  className?: string
}

// A row of cards that scrolls sideways when it doesn't fit. Swiping and the keyboard
// work by themselves; the arrows are for a mouse, and show only when there is more.
const CardRow = ({ children, label, className }: Props) => {
  // Refs
  const row = useRef<HTMLUListElement>(null)

  // States
  const [more, setMore] = useState({ back: false, forward: false })

  const measure = useCallback(() => {
    const el = row.current

    if (!el) return

    const back = el.scrollLeft > 8
    const forward = el.scrollLeft + el.clientWidth < el.scrollWidth - 8

    setMore(old => (old.back === back && old.forward === forward ? old : { back, forward }))
  }, [])

  useEffect(() => {
    if (!row.current) return

    const observer = new ResizeObserver(measure)

    observer.observe(row.current)

    return () => observer.disconnect()
  }, [measure])

  const scroll = (direction: number) => {
    const el = row.current

    el?.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: 'smooth' })
  }

  return (
    <div className={styles.rowWrap}>
      <ul ref={row} aria-label={label} onScroll={measure} className={classnames(styles.row, className)}>
        {children}
      </ul>
      {more.back && (
        <button type='button' className={styles.arrow} data-to='back' onClick={() => scroll(-1)} aria-label='Back'>
          <i className='tabler-chevron-left' aria-hidden='true' />
        </button>
      )}
      {more.forward && (
        <button type='button' className={styles.arrow} data-to='forward' onClick={() => scroll(1)} aria-label='More'>
          <i className='tabler-chevron-right' aria-hidden='true' />
        </button>
      )}
    </div>
  )
}

export default CardRow
