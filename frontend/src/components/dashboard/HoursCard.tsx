'use client'

// React Imports
import { useState } from 'react'
import type { CSSProperties, PointerEvent } from 'react'

// Component Imports
import ChartCard from './ChartCard'

// Type Imports
import type { Activity } from '@/services/dashboard'

// Util Imports
import { getRange } from './activity'
import { formatCount } from './format'

// Style Imports
import styles from './Charts.module.css'

const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// Two hours to a square leaves them big enough for a finger
const step = 2
const levels = [1, 2, 3, 4, 5]

const hourName = (hour: number) =>
  hour % 24 === 0 ? 'midnight' : hour === 12 ? 'noon' : `${hour % 12} ${hour < 12 ? 'am' : 'pm'}`

const hourTick = (hour: number) => `${hour % 12 || 12} ${hour % 24 < 12 ? 'am' : 'pm'}`

const spanName = (hour: number) => `${hourName(hour)} to ${hourName(hour + step)}`

const totalOf = (hours: number[][]) => hours.flat().reduce((sum, count) => sum + count, 0)

type Props = {
  activity: Pick<Activity, 'sent_hours' | 'read_hours' | 'range'>
  busy?: boolean
}

/** The week as a grid, darker where more messages went out or were opened */
const HoursCard = ({ activity, busy }: Props) => {
  // States
  const [wantsRead, setWantsRead] = useState(false)
  const [active, setActive] = useState<[number, number] | null>(null)

  // Vars
  const hasRead = totalOf(activity.read_hours) > 0
  const read = wantsRead && hasRead
  const hours = read ? activity.read_hours : activity.sent_hours
  const total = totalOf(hours)
  const used = hours[0].map((_, hour) => hours.some(day => day[hour] > 0))

  // The working day, and any earlier or later hours that were used
  const first = used.includes(true) ? used.indexOf(true) : 6
  const from = Math.min(6, Math.floor(first / step) * step)
  const until = Math.max(20, Math.ceil((used.lastIndexOf(true) + 1) / step) * step)
  const starts = Array.from({ length: (until - from) / step }, (_, index) => from + index * step)
  const grid = hours.map(day =>
    starts.map(start => day.slice(start, start + step).reduce((sum, count) => sum + count, 0))
  )
  const most = Math.max(...grid.flat())
  const topDay = grid.findIndex(day => day.includes(most))
  const verb = read ? 'opened' : 'sent'

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const { day, at } = (event.target as HTMLElement).dataset

    setActive(day && at ? [Number(day), Number(at)] : null)
  }

  return (
    <ChartCard
      title={read ? 'When people open your messages' : 'When your messages go out'}
      headline={total > 0 ? `${days[topDay]}, ${spanName(starts[grid[topDay].indexOf(most)])}` : 'Nothing yet'}
      note={
        total > 0
          ? `Your busiest time ${getRange(activity.range).within}${read ? ', on WhatsApp' : ''}`
          : `Nothing sent ${getRange(activity.range).within}`
      }
      busy={busy}
      control={
        hasRead && (
          <div role='group' aria-label='Show the time messages were' className={styles.switch}>
            <button type='button' aria-pressed={!read} onClick={() => setWantsRead(false)}>
              Sent
            </button>
            <button type='button' aria-pressed={read} onClick={() => setWantsRead(true)}>
              Opened
            </button>
          </div>
        )
      }
      table={
        total > 0
          ? {
              head: ['Day', ...starts.map(start => `${hourTick(start)} – ${hourTick(start + step)}`)],
              rows: grid.map((counts, day) => [days[day], ...counts.map(formatCount)])
            }
          : undefined
      }
    >
      <div className={styles.week} aria-hidden='true' style={{ '--count': starts.length } as CSSProperties}>
        <div
          className={styles.grid}
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={event => event.pointerType !== 'touch' && setActive(null)}
        >
          {grid.map((counts, day) => (
            <div key={day} className={styles.day}>
              <span>{days[day].slice(0, 3)}</span>
              {counts.map((count, at) => (
                <span
                  key={at}
                  className={styles.cell}
                  data-day={day}
                  data-at={at}
                  data-level={count > 0 ? Math.ceil((count / most) * levels.length) : undefined}
                  data-active={(active?.[0] === day && active[1] === at) || undefined}
                />
              ))}
            </div>
          ))}
          {active && active[1] < starts.length && (
            <p
              className={styles.cellTip}
              data-side={active[0] < 3 ? 'under' : 'over'}
              style={{ '--row': active[0], '--at': (active[1] + 0.5) / starts.length } as CSSProperties}
            >
              <strong>
                {formatCount(grid[active[0]][active[1]])} {verb}
              </strong>
              {days[active[0]]}, {spanName(starts[active[1]])}
            </p>
          )}
        </div>
        <div className={styles.hours}>
          {starts.map((start, index) => (
            <span key={start} data-odd={index % 2 || undefined}>
              {hourTick(start)}
            </span>
          ))}
        </div>
        <p className={styles.legend}>
          Fewer
          <span>
            {levels.map(level => (
              <span key={level} className={styles.cell} data-level={level} />
            ))}
          </span>
          More
        </p>
      </div>
    </ChartCard>
  )
}

export default HoursCard
