'use client'

// React Imports
import { useState } from 'react'
import type { CSSProperties, PointerEvent } from 'react'

// Type Imports
import type { Activity } from '@/services/dashboard'
import type { ChannelId } from '@configs/channels'

// Config Imports
import { getChannel } from '@configs/channels'

// Util Imports
import { columnName, columnTick, formatShort, scaleOf } from './activity'
import { formatCount } from './format'
import { pointerShare } from './pointer'

// Style Imports
import styles from './Activity.module.css'

type Props = {
  activity: Activity

  /** Fades the other channels */
  highlight?: ChannelId | null
  busy?: boolean

  /** Shown over the empty chart when nothing was sent */
  emptyText: string
}

export const channelColor = (id: ChannelId) => `var(--channel-${id})`

const ActivityChart = ({ activity, highlight, busy, emptyText }: Props) => {
  // States
  const [active, setActive] = useState<number | null>(null)

  // Vars
  const { columns, unit } = activity
  const channels = activity.channels.filter(channel => channel.sent > 0)
  const totals = columns.map((_, index) => channels.reduce((sum, channel) => sum + channel.series[index], 0))
  const scale = scaleOf(Math.max(...totals))
  const top = scale[scale.length - 1]
  const tickEvery = columns.length > 12 ? 5 : 1
  // On a channel's own page there is nothing to tell apart, so the chart takes the site's colour
  const colorOf = activity.channels.length > 1 ? channelColor : () => 'var(--mui-palette-primary-main)'
  const shown = active !== null && active < columns.length ? active : null

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const index = Math.floor(pointerShare(event) * columns.length)

    setActive(Math.min(columns.length - 1, Math.max(0, index)))
  }

  return (
    <div className={styles.chartBox} data-busy={busy || undefined}>
      {/* The same numbers are in the table below, which is what a screen reader gets */}
      <div className={styles.chart} aria-hidden='true'>
        <div className={styles.scale}>
          {channels.length > 0 &&
            scale.map(value => (
              <span key={value} style={{ insetBlockEnd: `${(value / top) * 100}%` }}>
                {formatShort(value)}
              </span>
            ))}
        </div>
        <div
          className={styles.plot}
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={event => event.pointerType !== 'touch' && setActive(null)}
        >
          {scale.map(value => (
            <span key={value} className={styles.line} style={{ insetBlockEnd: `${(value / top) * 100}%` }} />
          ))}
          {columns.map((column, index) => (
            <div key={column} className={styles.column} data-active={index === shown || undefined}>
              <div className={styles.stack} style={{ blockSize: `${(totals[index] / top) * 100}%` }}>
                {channels.map(
                  channel =>
                    channel.series[index] > 0 && (
                      <span
                        key={channel.id}
                        data-faded={(highlight && highlight !== channel.id) || undefined}
                        style={{ flexGrow: channel.series[index], backgroundColor: colorOf(channel.id) }}
                      />
                    )
                )}
              </div>
            </div>
          ))}
          {channels.length === 0 && <p className={styles.nothing}>{emptyText}</p>}
          {shown !== null && channels.length > 0 && (
            <div
              className={styles.tip}
              data-side={shown < columns.length / 2 ? 'after' : 'before'}
              style={{ '--at': (shown + 0.5) / columns.length } as CSSProperties}
            >
              <strong>{columnName(columns[shown], unit)}</strong>
              {totals[shown] === 0 ? (
                <p>Nothing sent</p>
              ) : (
                <dl>
                  {channels
                    .filter(channel => channel.series[shown] > 0)
                    .map(channel => (
                      <div key={channel.id}>
                        <dt>
                          <span className={styles.key} style={{ backgroundColor: colorOf(channel.id) }} />
                          {getChannel(channel.id).name}
                        </dt>
                        <dd>{formatCount(channel.series[shown])}</dd>
                      </div>
                    ))}
                  {channels.filter(channel => channel.series[shown] > 0).length > 1 && (
                    <div className={styles.tipTotal}>
                      <dt>Total</dt>
                      <dd>{formatCount(totals[shown])}</dd>
                    </div>
                  )}
                </dl>
              )}
            </div>
          )}
        </div>
        <div className={styles.ticks} data-narrow={columns.length > 12 || undefined}>
          {columns.map((column, index) => {
            // Counted from the end, so today always has its name
            const back = columns.length - 1 - index

            return (
              <span key={column} data-skip={back % 2 ? 'narrow' : back % 4 ? 'narrowest' : undefined}>
                {back % tickEvery === 0 && <em>{columnTick(column, unit, columns.length)}</em>}
              </span>
            )
          })}
        </div>
      </div>

      {channels.length > 0 && (
        <details className={styles.numbers}>
          <summary>
            <i className='tabler-chevron-right' aria-hidden='true' />
            Show as a table
          </summary>
          <div tabIndex={0} role='region' aria-label='Messages sent, as a table'>
            <table>
              <thead>
                <tr>
                  <th scope='col'>{{ day: 'Day', week: 'Week', month: 'Month' }[unit]}</th>
                  {channels.map(channel => (
                    <th key={channel.id} scope='col'>
                      {getChannel(channel.id).name}
                    </th>
                  ))}
                  {channels.length > 1 && <th scope='col'>Total</th>}
                </tr>
              </thead>
              <tbody>
                {columns
                  .map((column, index) => (
                    <tr key={column}>
                      <th scope='row'>{columnName(column, unit)}</th>
                      {channels.map(channel => (
                        <td key={channel.id}>{formatCount(channel.series[index])}</td>
                      ))}
                      {channels.length > 1 && <td>{formatCount(totals[index])}</td>}
                    </tr>
                  ))
                  .reverse()}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  )
}

export default ActivityChart
