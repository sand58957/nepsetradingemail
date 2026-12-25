// Next Imports
import Link from 'next/link'

// Component Imports
import AppLogo, { bubblePath } from '@core/svg/Logo'
import RidgeLines from '@components/layout/shared/RidgeLines'

// Styles Imports
import styles from './home.module.css'

const promises = ['No card required', 'Prices in rupees', 'Five channels, one login']

const GetStarted = () => {
  return (
    <section className={styles.closing}>
      <RidgeLines className={styles.closingLines} />
      <span className={styles.closingMark} aria-hidden='true'>
        <svg viewBox='0 0 100 100'>
          <path d={bubblePath} />
        </svg>
        <AppLogo />
      </span>
      <h2>Start with your first 500 subscribers</h2>
      <p>It’s free, and you can upgrade when your list grows.</p>
      <div className={styles.closingActions}>
        <Link href='/register' className={styles.buttonWhite}>
          Get started free
        </Link>
        <Link href='#pricing-plans' className={styles.buttonGhost}>
          Compare plans
        </Link>
      </div>
      <ul className={styles.closingTicks}>
        {promises.map(promise => (
          <li key={promise}>
            <i className='tabler-check' aria-hidden='true' />
            {promise}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default GetStarted
