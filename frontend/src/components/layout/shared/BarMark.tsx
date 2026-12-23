// Component Imports
import AppLogo, { bubblePath } from '@core/svg/Logo'

// Styles Imports
import styles from './PhoneBar.module.css'

/** The logo in its frame, standing up out of the phone bar */
const BarMark = () => (
  <span className={styles.mark}>
    <svg viewBox='0 0 100 100' aria-hidden='true'>
      <path d={bubblePath} />
    </svg>
    <AppLogo />
  </span>
)

export default BarMark
