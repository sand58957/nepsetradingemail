// Next Imports
import Link from 'next/link'

// Component Imports
import CardRow from './CardRow'
import { channelVisuals } from './ChannelVisuals'

// Data Imports
import { channelPageById } from '@/data/channelPages'
import { channels } from '@/data/landingChannels'
import { findPlan } from '@/data/landingPlans'

// Styles Imports
import homeStyles from './home.module.css'
import styles from './channels.module.css'

const ChannelCards = () => {
  return (
    <section id='channels' className={`${homeStyles.section} ${homeStyles.sectionBand}`}>
      <p className={homeStyles.eyebrow}>Five channels</p>
      <h2 className={homeStyles.heading}>Choose your channels</h2>
      <CardRow label='Channels' className={styles.cards}>
        {channels.map(channel => {
          // The smallest list, billed yearly: the lowest price anyone can pay for it
          const price = findPlan(channel.id, 500, true)

          return (
            <li key={channel.id} id={`channel-${channel.id}`} className={styles.card} data-channel={channel.id}>
              <div className={styles.visual} aria-hidden='true'>
                <i className={channel.icon} />
                {channelVisuals[channel.id]}
              </div>
              <div className={styles.text}>
                <h3>
                  <i className={channel.icon} aria-hidden='true' />
                  {channel.name}
                </h3>
                <p>{channel.description}</p>
                <p className={styles.through}>
                  <span>Sends through</span> {channel.sendsThrough}
                </p>
                <p className={styles.price}>
                  {price.plan === 'Free' ? (
                    <strong>Free to start</strong>
                  ) : (
                    <>
                      From <strong>{price.display}</strong>/month
                    </>
                  )}
                  <span>{price.plan} plan</span>
                </p>
                <Link href={`/${channelPageById[channel.id].slug}`} className={styles.more}>
                  {channelPageById[channel.id].label}
                  <i className='tabler-arrow-right' aria-hidden='true' />
                </Link>
              </div>
            </li>
          )
        })}
      </CardRow>
      <p className={homeStyles.note}>Prices are for up to 500 subscribers, billed yearly.</p>
    </section>
  )
}

export default ChannelCards
