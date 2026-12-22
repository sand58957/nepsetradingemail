// React Imports
import type { ReactNode } from 'react'

// MUI Imports
import Card from '@mui/material/Card'
import Skeleton from '@mui/material/Skeleton'

// Third-party Imports
import classnames from 'classnames'

// Style Imports
import styles from './dashboard.module.css'

export type Stat = {
  label: string
  value: ReactNode
  hint?: ReactNode
  action?: ReactNode
}

const StatStrip = ({ stats, loading }: { stats: Stat[]; loading?: boolean }) => (
  <Card
    component='dl'
    className={classnames(styles.stats, {
      [styles.statsThree]: stats.length === 3,
      [styles.statsSix]: stats.length === 6
    })}
    aria-busy={loading}
  >
    {stats.map(stat => (
      <div key={stat.label} className={styles.stat}>
        <dt>
          {stat.label}
          {stat.action}
        </dt>
        <dd className={styles.statValue}>{loading ? <Skeleton width='60%' /> : stat.value}</dd>
        <dd className={styles.statHint}>{loading ? <Skeleton width='80%' /> : stat.hint}</dd>
      </div>
    ))}
  </Card>
)

export default StatStrip
