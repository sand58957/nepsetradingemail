'use client'

// React Imports
import { useId, useState } from 'react'
import type { CSSProperties, PointerEvent } from 'react'

// Component Imports
import ChartCard from './ChartCard'

// Type Imports
import type { Activity } from '@/services/dashboard'

// Util Imports
import { columnName, columnTick } from './activity'
import { pointerShare } from './pointer'

// Style Imports
import styles from './Charts.module.css'

type Props = {
  title: string
  headline: string
  note?: string
  activity: Pick<Activity, 'columns' | 'unit'>

  /** One value for each column, or null where there is nothing to measure */
  points: (number | null)[]

  /** The values the scale is marked at, lowest first */
  scale: number[]
  format: (value: number) => string

  /** For the scale, where there is less room */
  formatScale?: (value: number) => string

  /** What a value is, in the table and beside the pointer */
  valueName: string
  color?: string
  blue?: boolean
  busy?: boolean
  emptyText: string
}

/** One value over time, as a line. The line is filled only when the scale starts at zero. */
const TrendCard = ({
  title,
  headline,
  note,
  activity: { columns, unit },
  points,
  scale,
  format,
  formatScale = format,
  valueName,
  color = 'var(--mui-palette-primary-main)',
  blue,
  busy,
  emptyText
}: Props) => {
  // States
  const [active, setActive] = useState<number | null>(null)

  // Hooks
  const fade = useId()

  // Vars
  const low = scale[0]
  const high = scale[scale.length - 1]
  const x = (index: number) => ((index + 0.5) / columns.length) * 100
  const y = (value: number) => ((value - low) / (high - low)) * 100
  const known = points.flatMap((value, index) => (value === null ? [] : [{ index, value }]))
  const last = known[known.length - 1]
  const shown = known.find(({ index }) => index === active)
  const line = known.map(({ index, value }, at) => `${at ? 'L' : 'M'}${x(index)} ${100 - y(value)}`).join('')
  const marks = known.length <= 14 ? known : [last]
  const ticks = [0, Math.floor((columns.length - 1) / 2), columns.length - 1]

  // The nearest column that has a value
  const point = (event: PointerEvent<HTMLDivElement>) => {
    if (!known.length) return

    const at = pointerShare(event) * 100

    setActive(
      known.reduce((best, next) => (Math.abs(x(next.index) - at) < Math.abs(x(best.index) - at) ? next : best)).index
    )
  }

  return (
    <ChartCard
      blue={blue}
      title={title}
      headline={headline}
      note={note}
      busy={busy}
      table={
        known.length > 0
          ? {
              head: [{ day: 'Day', week: 'Week', month: 'Month' }[unit], valueName],
              rows: known.map(({ index, value }) => [columnName(columns[index], unit), format(value)]).reverse()
            }
          : undefined
      }
    >
      {/* The table has the same numbers, for a screen reader too */}
      <div className={styles.trend} aria-hidden='true' style={{ '--color': color } as CSSProperties}>
        <div className={styles.scale}>
          {scale.map(value => (
            <span key={value} style={{ insetBlockEnd: `${y(value)}%` }}>
              {formatScale(value)}
            </span>
          ))}
        </div>
        <div
          className={styles.plot}
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={event => event.pointerType !== 'touch' && setActive(null)}
        >
          {(known.length > 0 ? scale : [low, high]).map(value => (
            <span key={value} className={styles.line} style={{ insetBlockEnd: `${y(value)}%` }} />
          ))}
          {known.length === 0 ? (
            <p className={styles.nothing}>{emptyText}</p>
          ) : (
            <>
              <svg viewBox='0 0 100 100' preserveAspectRatio='none'>
                {low === 0 && known.length > 1 && (
                  <>
                    <linearGradient id={fade} x2='0' y2='1'>
                      <stop className={styles.fade} />
                      <stop className={styles.fade} offset='1' />
                    </linearGradient>
                    <path fill={`url(#${fade})`} d={`${line}L${x(last.index)} 100L${x(known[0].index)} 100Z`} />
                  </>
                )}
                <path className={styles.stroke} d={line} />
              </svg>
              {marks.map(({ index, value }) => (
                <span
                  key={index}
                  className={styles.dot}
                  style={{ insetInlineStart: `${x(index)}%`, insetBlockEnd: `${y(value)}%` }}
                />
              ))}
              {shown && (
                <>
                  <span className={styles.cross} style={{ insetInlineStart: `${x(shown.index)}%` }} />
                  <span
                    className={styles.dot}
                    data-active=''
                    style={{ insetInlineStart: `${x(shown.index)}%`, insetBlockEnd: `${y(shown.value)}%` }}
                  />
                  <p className={styles.tip} style={{ '--at': x(shown.index) / 100 } as CSSProperties}>
                    <strong>{format(shown.value)}</strong>
                    {columnName(columns[shown.index], unit)}
                  </p>
                </>
              )}
            </>
          )}
        </div>
        <div className={styles.ticks}>
          {ticks.map((index, at) => (
            <span key={at} style={at === 1 ? { insetInlineStart: `${x(index)}%` } : undefined}>
              {columnTick(columns[index], unit, columns.length)}
            </span>
          ))}
        </div>
      </div>
    </ChartCard>
  )
}

export default TrendCard
