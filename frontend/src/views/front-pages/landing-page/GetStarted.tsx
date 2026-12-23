// Next Imports
import Link from 'next/link'

// Component Imports
import AppLogo, { bubblePath } from '@core/svg/Logo'
import RidgeLines from '@components/layout/shared/RidgeLines'

// Styles Imports
import styles from './home.module.css'

const GetStarted = () => {
  return (
    <section className={styles.closing}>
      <RidgeLines className={styles.closingLines} />
      <div>
        <h2>Start with your first 500 subscribers</h2>
        <p>It’s free, and you can upgrade when your list grows.</p>
        <Link href='/register' className={styles.buttonWhite}>
          Get started free
        </Link>
      </div>
      <span className={styles.closingMark} aria-hidden='true'>
        <svg viewBox='0 0 100 100'>
          <path d={bubblePath} />
        </svg>
        <AppLogo />
      </span>
    </section>
  )
}

export default GetStarted
