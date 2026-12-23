// Component Imports
import { channelColor } from './ActivityChart'
import ChartCard from './ChartCard'

// Type Imports
import type { ActivityRange, ChannelActivity } from '@/services/dashboard'
import type { ChannelId } from '@configs/channels'

// Config Imports
import { getChannel } from '@configs/channels'

// Util Imports
import { changeOf, formatShort, getRange } from './activity'
import { formatCount } from './format'

// Style Imports
import styles from './Charts.module.css'

const signs = { up: '+', down: '−', same: '' }

const changeText = ({ sent, previous_sent: previous }: ChannelActivity) => {
  const change = changeOf(sent, previous)

  return change ? `${signs[change.direction]}${change.text}` : '–'
}

/** What the bars come down to, in a few words */
const summaryOf = (compared: ChannelActivity[]) => {
  const grown = compared.filter(channel => channel.sent > channel.previous_sent).length

  if (compared.length === 0) return 'Nothing to compare yet'
  if (compared.length === 1) return `${getChannel(compared[0].id).name} ${grown > 0 ? 'grew' : 'didn’t grow'}`
  if (grown === compared.length) return `All ${grown} channels grew`

  return grown === 0 ? 'No channel grew' : `${grown} of ${compared.length} channels grew`
}

type Props = {
  channels: ChannelActivity[]
  range: ActivityRange
  onHighlight: (channel: ChannelId | null) => void
  busy?: boolean
}

/** Every channel now, over the same channel in the period before */
const CompareCard = ({ channels, range, onHighlight, busy }: Props) => {
  // Vars
  const { within, before } = getRange(range)
  const rows = channels
    .filter(channel => channel.sent > 0 || channel.previous_sent > 0)
    .sort((a, b) => b.sent - a.sent || b.previous_sent - a.previous_sent)
  const most = Math.max(1, ...rows.flatMap(channel => [channel.sent, channel.previous_sent]))

  return (
    <ChartCard
      plain
      title='Now and before'
      headline={summaryOf(rows.filter(channel => channel.previous_sent > 0))}
      note={`Messages sent ${within}, against ${before}`}
      busy={busy}
      table={
        rows.length > 0
          ? {
              head: ['Channel', 'Now', 'Before', 'Change'],
              rows: rows.map(channel => [
                getChannel(channel.id).name,
                formatCount(channel.sent),
                formatCount(channel.previous_sent),
                changeText(channel)
              ])
            }
          : undefined
      }
    >
      {rows.length === 0 ? (
        <p className={styles.none}>Nothing was sent in either period.</p>
      ) : (
        <>
          <ul className={styles.pairs} onPointerLeave={() => onHighlight(null)}>
            {rows.map(channel => (
              <li key={channel.id} onPointerEnter={event => event.pointerType === 'mouse' && onHighlight(channel.id)}>
                <span>{getChannel(channel.id).name}</span>
                <span className={styles.pairCounts} aria-hidden='true'>
                  {formatShort(channel.previous_sent)} → {formatShort(channel.sent)}
                </span>
                <span className={styles.pairValue}>{changeText(channel)}</span>
                <span className={styles.pair}>
                  <span
                    style={{ inlineSize: `${(channel.sent / most) * 100}%`, backgroundColor: channelColor(channel.id) }}
                  />
                  <span style={{ inlineSize: `${(channel.previous_sent / most) * 100}%` }} />
                </span>
                <span className={styles.hidden}>
                  {formatCount(channel.sent)} now, {formatCount(channel.previous_sent)} before
                </span>
              </li>
            ))}
          </ul>
          <p className={styles.legend} aria-hidden='true'>
            <span className={styles.nowKey} />
            Now
            <span className={styles.beforeKey} />
            Before
          </p>
        </>
      )}
    </ChartCard>
  )
}

export default CompareCard
