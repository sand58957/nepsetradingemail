// Component Imports
import { channelColor } from './ActivityChart'
import { ChartCardSkeleton } from './ChartCard'
import TrendCard from './TrendCard'

// Type Imports
import type { Activity } from '@/services/dashboard'

// Util Imports
import { columnTick, formatShort, getRange, shareSeries, smallScaleOf, sumSeries } from './activity'
import { formatCount } from './format'

// Style Imports
import styles from './Charts.module.css'

const percent = (value: number) => `${value.toFixed(1)}%`
const wholePercent = (value: number) => `${Math.round(value)}%`

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

/** How a share moved, in points. A share of nothing has nothing to compare with. */
const moved = (now: number, part: number, whole: number, before: string) => {
  if (!whole) return `Nothing sent in ${before}`

  const points = now - (part / whole) * 100

  return Math.abs(points) < 0.05
    ? `The same as ${before}`
    : `${Math.abs(points).toFixed(1)} points ${points > 0 ? 'higher' : 'lower'} than ${before}`
}

/** Close enough to see the line move, on a scale that ends at 100% */
const rateScale = (points: (number | null)[]) => {
  const known = points.filter(point => point !== null)
  const low = known.length > 0 ? Math.min(...known) : 0
  const start = [95, 90, 80, 50].find(floor => low >= floor) ?? 0

  return [start, (start + 100) / 2, 100]
}

/** The charts under Home's main one: what arrived, what was opened and how many people it can reach */
const Insights = ({ activity, busy }: { activity: Activity; busy?: boolean }) => {
  // Vars
  const { columns, unit, range } = activity
  const count = columns.length
  const { before, within } = getRange(range)
  const channels = activity.channels.filter(channel => !channel.unavailable)
  const emptyText = `Nothing sent ${within}`

  const reporting = channels.filter(channel => channel.delivered_series)
  const delivered = sumSeries(
    reporting.map(channel => channel.delivered_series),
    count
  )
  const reported = sumSeries(
    reporting.map(channel => channel.series),
    count
  )
  const deliveredRate = sum(reported) > 0 ? (sum(delivered) / sum(reported)) * 100 : null
  const deliveredPoints = shareSeries(delivered, reported)

  const opening = channels.find(channel => channel.id === 'whatsapp' && channel.ever_sent && channel.read_series)
  const readRate = opening && opening.sent > 0 ? ((opening.read ?? 0) / opening.sent) * 100 : null

  const contacts = sumSeries(
    channels.map(channel => channel.contact_series),
    count
  )
  const contactsNow = contacts[count - 1]
  const added = contactsNow - contacts[0]
  const growth =
    added > 0 ? `${formatCount(added)} added since ${columnTick(columns[0], unit, count)}` : `None added ${within}`
  const uncounted = channels.some(channel => !channel.contact_series && channel.contacts > 0)

  return (
    <div className={styles.rowBox}>
      <div className={styles.row}>
        {reporting.some(channel => channel.ever_sent) && (
          <TrendCard
            title='Delivered'
            headline={deliveredRate === null ? '–' : percent(deliveredRate)}
            note={
              deliveredRate === null
                ? undefined
                : moved(
                    deliveredRate,
                    sum(reporting.map(channel => channel.previous_delivered)),
                    sum(reporting.map(channel => channel.previous_sent)),
                    before
                  )
            }
            activity={activity}
            points={deliveredPoints}
            scale={rateScale(deliveredPoints)}
            format={percent}
            formatScale={value => `${value}%`}
            valueName='Delivered'
            busy={busy}
            emptyText={emptyText}
          />
        )}
        {opening && (
          <TrendCard
            title='Opened on WhatsApp'
            headline={readRate === null ? '–' : percent(readRate)}
            note={readRate === null ? undefined : moved(readRate, opening.previous_read, opening.previous_sent, before)}
            activity={activity}
            points={shareSeries(opening.read_series ?? [], opening.series)}
            scale={[0, 50, 100]}
            format={percent}
            formatScale={wholePercent}
            valueName='Opened'
            color={channelColor('whatsapp')}
            busy={busy}
            emptyText={emptyText}
          />
        )}
        {contactsNow > 0 && (
          <TrendCard
            blue
            title='Contacts'
            headline={formatCount(contactsNow)}
            note={growth + (uncounted ? ', not counting email' : '')}
            activity={activity}
            points={contacts}
            scale={smallScaleOf(contactsNow)}
            format={formatCount}
            formatScale={formatShort}
            valueName='Contacts'
            busy={busy}
            emptyText='No contacts yet'
          />
        )}
      </div>
    </div>
  )
}

export const InsightsSkeleton = () => (
  <div className={styles.rowBox}>
    <div className={styles.row}>
      <ChartCardSkeleton title='Delivered' />
      <ChartCardSkeleton title='Opened on WhatsApp' />
      <ChartCardSkeleton title='Contacts' blue />
    </div>
  </div>
)

export default Insights
