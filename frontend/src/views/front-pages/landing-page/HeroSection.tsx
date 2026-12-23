// Component Imports
import RidgeLines from '@components/layout/shared/RidgeLines'
import Showcase from '@components/layout/auth/Showcase'
import PlanFinder from './PlanFinder'

// Styles Imports
import styles from './hero.module.css'

const promises = ['Free for 500 subscribers', 'No card required', 'Prices in rupees']

const HeroSection = () => {
  return (
    <section id='home' className={styles.hero}>
      <div className={styles.banner}>
        <RidgeLines className={styles.lines} />
        <div>
          <h1 className={styles.title}>Reach customers all over Nepal</h1>
          <p className={styles.lede}>Email, SMS, WhatsApp, Telegram and Messenger campaigns from one dashboard</p>
          <ul className={styles.promises}>
            {promises.map(promise => (
              <li key={promise}>
                <i className='tabler-check' aria-hidden='true' />
                {promise}
              </li>
            ))}
          </ul>
        </div>
        <div className={styles.showcase}>
          <Showcase />
        </div>
      </div>
      <PlanFinder />
    </section>
  )
}

export default HeroSection
