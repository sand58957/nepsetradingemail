// Next Imports
import Link from 'next/link'

// Third-party Imports
import classnames from 'classnames'

// Component Imports
import Scenery from '@components/layout/shared/Scenery'
import MessageLine from './MessageLine'

// Styles Imports
import styles from './styles.module.css'
import heroStyles from './hero.module.css'
import frontCommonStyles from '@views/front-pages/styles.module.css'

const HeroSection = () => {
  return (
    <section id='home' className={heroStyles.hero}>
      <Scenery className={heroStyles.scene} priority />
      <div className={classnames(heroStyles.text, frontCommonStyles.layoutSpacing)}>
        <h1 className={heroStyles.title}>Reach customers all over Nepal</h1>
        <p className={heroStyles.lede}>
          Nepal Fillings is the marketing platform that sends your email, SMS, WhatsApp, Telegram and Messenger
          campaigns from one dashboard.
        </p>
        <div className={styles.actions}>
          <Link href='/register' className={classnames(styles.button, styles.buttonPrimary)}>
            Get started free
          </Link>
          <Link href='/pricing' className={classnames(styles.button, styles.buttonSecondary)}>
            View pricing
          </Link>
        </div>
        <p className={heroStyles.note}>Free for your first 500 subscribers. No card required.</p>
      </div>
      <MessageLine />
    </section>
  )
}

export default HeroSection
