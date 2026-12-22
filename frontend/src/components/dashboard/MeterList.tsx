// MUI Imports
import Skeleton from '@mui/material/Skeleton'

// Util Imports
import { formatCount, formatPercent } from './format'

// Style Imports
import styles from './dashboard.module.css'

export type Meter = {
  label: string
  value: number

  /** What the bar is a share of. Leave out for a plain figure without a bar. */
  of?: number
  tone?: 'good' | 'bad' | 'quiet'
}

type Props = {
  meters: Meter[]
  loading?: boolean

  /** Turn off when the bars compare sizes with each other instead of showing a share */
  showShare?: boolean
}

const MeterList = ({ meters, loading, showShare = true }: Props) => (
  <dl className={styles.meters} aria-busy={loading}>
    {meters.map(({ label, value, of, tone }, index) => (
      <div key={`${label}-${index}`}>
        <dt>
          <span className={styles.meterLabel}>{label}</span>
          <span className={styles.meterValue}>
            {loading ? (
              <Skeleton width={72} />
            ) : (
              <>
                {formatCount(value)}
                {showShare && of !== undefined && <span>{formatPercent(value, of)}</span>}
              </>
            )}
          </span>
        </dt>
        {of !== undefined && (
          <dd className={styles.track} aria-hidden='true'>
            {!loading && value > 0 && of > 0 && (
              <span
                className={styles.fill}
                data-tone={tone}
                style={{ inlineSize: `${Math.min(100, (value / of) * 100)}%` }}
              />
            )}
          </dd>
        )}
      </div>
    ))}
  </dl>
)

export default MeterList
