// MUI Imports
import Skeleton from '@mui/material/Skeleton'

// Style Imports
import styles from './Activity.module.css'

/** Holds the place of the figures and the chart, so nothing jumps when they arrive */
const ActivitySkeleton = ({ label }: { label: string }) => (
  <>
    <div>
      <p className={styles.figureLabel}>{label}</p>
      <p className={styles.headline}>
        <Skeleton width={144} />
      </p>
      <p className={styles.change}>
        <Skeleton width={216} />
      </p>
    </div>
    <Skeleton variant='rounded' className={styles.chartSkeleton} />
  </>
)

export default ActivitySkeleton
