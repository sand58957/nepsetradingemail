// Type Imports
import type { Activity, ActivityRange, ChannelActivity } from '@/services/dashboard'

// Util Imports
import { formatCount } from './format'

export const ranges: { value: ActivityRange; label: string; before: string; within: string }[] = [
  { value: '7d', label: '7 days', before: 'the 7 days before', within: 'in the last 7 days' },
  { value: '30d', label: '30 days', before: 'the 30 days before', within: 'in the last 30 days' },
  { value: '12w', label: '12 weeks', before: 'the 12 weeks before', within: 'in the last 12 weeks' },
  { value: '12m', label: '12 months', before: 'the same time a year earlier', within: 'in the last 12 months' }
]

export const getRange = (value: ActivityRange) => ranges.find(range => range.value === value) as (typeof ranges)[number]

type Unit = Activity['unit']

// Columns are plain dates. Reading and writing them in UTC keeps every visitor on the same day.
const write = (date: Date, options: Intl.DateTimeFormatOptions) =>
  date.toLocaleDateString('en-GB', { timeZone: 'UTC', ...options })

/** The short name under a column */
export const columnTick = (column: string, unit: Unit, count: number) => {
  const date = new Date(column)

  if (unit === 'month') return write(date, { month: 'short' })
  if (count <= 7) return write(date, { weekday: 'short', day: 'numeric' })

  return write(date, { day: 'numeric', month: 'short' })
}

/** The full name of a column */
export const columnName = (column: string, unit: Unit) => {
  const date = new Date(column)

  if (unit === 'month') return write(date, { month: 'long', year: 'numeric' })
  if (unit === 'day') return write(date, { weekday: 'long', day: 'numeric', month: 'long' })

  const last = new Date(date.getTime() + 6 * 24 * 60 * 60 * 1000)
  const sameMonth = date.getUTCMonth() === last.getUTCMonth()

  return `${write(date, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} – ${write(last, { day: 'numeric', month: 'long' })}`
}

export const totalOf = (channels: ChannelActivity[]) => {
  const reported = channels.filter(channel => channel.delivered !== null)
  const sum = (list: ChannelActivity[], value: (channel: ChannelActivity) => number) =>
    list.reduce((total, channel) => total + value(channel), 0)

  return {
    sent: sum(channels, channel => channel.sent),
    previousSent: sum(channels, channel => channel.previous_sent),
    failed: sum(channels, channel => channel.failed),

    // Email has no delivery reports, so it can't count against the rate
    delivered: sum(reported, channel => channel.delivered ?? 0),
    reported: sum(reported, channel => channel.sent)
  }
}

/** Adds up one list per channel, column by column. Channels without the list are left out. */
export const sumSeries = (lists: (number[] | null | undefined)[], length: number) =>
  Array.from({ length }, (_, index) => lists.reduce((sum, list) => sum + (list?.[index] ?? 0), 0))

/** A share for each column, in percent. A column nothing was sent in has none. */
export const shareSeries = (parts: number[], wholes: number[]) =>
  parts.map((part, index) => (wholes[index] > 0 ? (part / wholes[index]) * 100 : null))

export type Change = { direction: 'up' | 'down' | 'same'; text: string }

/** How this period compares with the one before it. Nothing before means there is no percentage to give. */
export const changeOf = (now: number, before: number): Change | null => {
  if (!before) return null

  const share = ((now - before) / before) * 100

  if (Math.abs(share) < 0.5) return { direction: 'same', text: '0%' }

  return { direction: share > 0 ? 'up' : 'down', text: `${formatCount(Math.round(Math.abs(share)))}%` }
}

/** The column with the most in it */
export const busiestColumn = ({ channels, columns, unit }: Activity) => {
  const totals = columns.map((_, index) => channels.reduce((sum, channel) => sum + channel.series[index], 0))
  const most = Math.max(...totals)

  return most > 0 ? { name: columnName(columns[totals.indexOf(most)], unit), sent: most } : null
}

/** Round steps for the scale, so the top one is just above the highest column */
export const scaleOf = (highest: number) => {
  const rough = Math.max(highest, 5) / 5
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map(size => size * magnitude).find(size => size >= rough && Number.isInteger(size))
  const size = step ?? Math.ceil(rough)
  const count = Math.max(1, Math.ceil(highest / size))

  return Array.from({ length: count + 1 }, (_, index) => index * size)
}

/** A scale of three marks for a small chart: zero, the middle and a round number above the highest value */
export const smallScaleOf = (highest: number) => {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(highest, 2)))
  const top =
    [1, 2, 3, 4, 5, 6, 8, 10, 20].map(size => size * magnitude).find(size => size >= highest && size >= 2) ?? 2

  return [0, top / 2, top]
}

export const formatShort = (value: number) =>
  value >= 1000 ? `${(value / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })}k` : String(value)
