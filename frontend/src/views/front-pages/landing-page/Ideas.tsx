// React Imports
import { useState } from 'react'

// Third-party Imports
import classnames from 'classnames'

// Image Imports
import clinics from '@assets/images/landing/scenes/clinics.webp'
import restaurants from '@assets/images/landing/scenes/restaurants.webp'
import schools from '@assets/images/landing/scenes/schools.webp'
import shops from '@assets/images/landing/scenes/shops.webp'
import trading from '@assets/images/landing/scenes/trading.webp'
import travel from '@assets/images/landing/scenes/travel.webp'
import wallpaperAvif from '@assets/images/landing/hero-day-phone.avif'
import wallpaperWebp from '@assets/images/landing/hero-day-phone.webp'

// Data Imports
import { businesses } from '@/data/landingIdeas'
import { channelById } from '@/data/landingChannels'

// Styles Imports
import homeStyles from './home.module.css'
import styles from './ideas.module.css'

const scenes = { clinics, restaurants, schools, shops, trading, travel }

const Ideas = () => {
  // States
  const [business, setBusiness] = useState(businesses[0])
  const [chosen, setChosen] = useState(0)

  const idea = business.ideas[chosen]
  const channel = channelById[idea.channel]

  return (
    <section id='ideas' className={homeStyles.section}>
      <h2 className={homeStyles.heading}>What will you send?</h2>

      <div className={styles.pills} role='group' aria-label='Kind of business'>
        {businesses.map(item => (
          <button
            key={item.id}
            type='button'
            aria-pressed={item.id === business.id}
            onClick={() => {
              setBusiness(item)
              setChosen(0)
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className={styles.stage} data-business={business.id}>
        <div className={styles.stageText}>
          <p>{business.label}</p>
          <h3>{business.headline}</h3>
          <p>{business.summary}</p>
        </div>
        {/* The key brings each scene in fresh instead of leaving the last one up while it loads */}
        <img
          key={business.id}
          src={scenes[business.id].src}
          alt=''
          loading='lazy'
          decoding='async'
          className={styles.scene}
        />

        <div className={styles.phone} role='group' aria-label='How it looks on a customer’s phone'>
          <picture className={styles.wallpaper}>
            <source type='image/avif' srcSet={wallpaperAvif.src} />
            <img src={wallpaperWebp.src} alt='' loading='lazy' decoding='async' />
          </picture>
          <p className={styles.clock} aria-hidden='true'>
            <span>Friday</span>
            10:24
          </p>
          {/* The key restarts the arrival animation for each message */}
          <div key={`${business.id}-${chosen}`} className={styles.notice} aria-live='polite'>
            <p>
              <i className={channel.icon} data-channel={idea.channel} aria-hidden='true' />
              {channel.name}
              <span>now</span>
            </p>
            <strong>{business.sender}</strong>
            <p>{idea.text}</p>
          </div>
        </div>
      </div>

      <ul className={styles.ideas} aria-label={`Sample messages for ${business.label.toLowerCase()}`}>
        {business.ideas.map((item, index) => (
          <li key={item.title}>
            <button
              type='button'
              aria-pressed={index === chosen}
              className={classnames(styles.idea, { [styles.ideaChosen]: index === chosen })}
              onClick={() => setChosen(index)}
            >
              <i className={channelById[item.channel].icon} data-channel={item.channel} aria-hidden='true' />
              <strong>{item.title}</strong>
              <span>
                {channelById[item.channel].name}, {item.when}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className={homeStyles.note}>Sample messages for made-up businesses. Choose one to see it on the phone.</p>
    </section>
  )
}

export default Ideas
