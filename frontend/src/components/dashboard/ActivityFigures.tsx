// Type Imports
import type { Activity } from '@/services/dashboard'

// Util Imports
import { busiestColumn, changeOf, getRange, totalOf } from './activity'
import { formatCount, formatPercent } from './format'

// Style Imports
import styles from './Activity.module.css'

type Props = {
  activity: Activity
  label: string
}

const words = { up: 'more than', down: 'less than', same: 'about the same as' }

/** The one big number above a chart, how it compares with the period before, and three smaller ones */
const ActivityFigures = ({ activity, label }: Props) => {
  // Vars
  const { sent, previousSent, delivered, failed, reported } = totalOf(activity.channels)
  const busiest = busiestColumn(activity)
  const range = getRange(activity.range)
  const change = changeOf(sent, previousSent)

  return (
    <div className={styles.figures}>
      <div>
        <p className={styles.figureLabel}>{label}</p>
        <p className={styles.headline}>{formatCount(sent)}</p>
        <p className={styles.change}>
          {change ? (
            <>
              {change.direction !== 'same' && (
                <strong>
                  <i className={`tabler-arrow-${change.direction}`} aria-hidden='true' />
                  {change.text}
                </strong>
              )}{' '}
              {words[change.direction]} {range.before}
            </>
          ) : (
            `Nothing was sent ${range.value === '12m' ? 'a year earlier' : `in ${range.before}`}`
          )}
        </p>
      </div>
      {sent > 0 && (
        <dl className={styles.sideFigures}>
          {/* Email alone has no delivery reports to show */}
          {reported > 0 && (
            <>
              <div>
                <dt>Delivered</dt>
                <dd>{formatPercent(delivered, reported)}</dd>
                <dd className={styles.sideHint}>
                  {reported < sent ? 'Not counting email' : `${formatCount(delivered)} messages`}
                </dd>
              </div>
              <div>
                <dt>Failed</dt>
                <dd>{formatCount(failed)}</dd>
                <dd className={styles.sideHint}>Not counted as sent</dd>
              </div>
            </>
          )}
          {busiest && (
            <div>
              <dt>Busiest {activity.unit}</dt>
              <dd>{formatCount(busiest.sent)}</dd>
              <dd className={styles.sideHint}>{busiest.name}</dd>
            </div>
          )}
        </dl>
      )}
    </div>
  )
}

export default ActivityFigures
