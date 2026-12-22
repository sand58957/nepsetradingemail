// Type Imports
import type { ActivityRange } from '@/services/dashboard'

// Util Imports
import { ranges } from './activity'

// Style Imports
import styles from './Activity.module.css'

type Props = {
  value: ActivityRange
  onChange: (range: ActivityRange) => void
}

const RangeControl = ({ value, onChange }: Props) => (
  <div role='group' aria-label='Period' className={styles.ranges}>
    {ranges.map(range => (
      <button
        key={range.value}
        type='button'
        aria-pressed={range.value === value}
        onClick={() => range.value !== value && onChange(range.value)}
      >
        {range.label}
      </button>
    ))}
  </div>
)

export default RangeControl
