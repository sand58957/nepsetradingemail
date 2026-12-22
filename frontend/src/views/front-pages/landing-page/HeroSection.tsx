// Component Imports
import Scenery from '@components/layout/shared/Scenery'
import PlanFinder from './PlanFinder'

// Styles Imports
import styles from './hero.module.css'

const promises = [
  { icon: 'tabler-gift', text: 'Free for 500 subscribers' },
  { icon: 'tabler-credit-card-off', text: 'No card required' },
  { icon: 'tabler-currency-rupee-nepalese', text: 'Prices in rupees' }
]

const HeroSection = () => {
  return (
    <section id='home' className={styles.hero}>
      <div className={styles.banner}>
        <Scenery className={styles.scene} priority />
        <h1 className={styles.title}>Reach customers all over Nepal</h1>
        <p className={styles.lede}>Email, SMS, WhatsApp, Telegram and Messenger campaigns from one dashboard</p>
        <ul className={styles.promises}>
          {promises.map(promise => (
            <li key={promise.text}>
              <i className={promise.icon} aria-hidden='true' />
              {promise.text}
            </li>
          ))}
        </ul>
      </div>
      <PlanFinder />
    </section>
  )
}

export default HeroSection
