// Next Imports
import Link from 'next/link'

// Component Imports
import GetStarted from '../landing-page/GetStarted'
import { channelVisuals } from '../landing-page/ChannelVisuals'

// Data Imports
import { channelPages } from '@/data/channelPages'
import type { ChannelPage } from '@/data/channelPages'
import { channelById } from '@/data/landingChannels'
import { findPlan } from '@/data/landingPlans'

// Styles Imports
import homeStyles from '../landing-page/home.module.css'
import channelStyles from '../landing-page/channels.module.css'
import helpStyles from '../landing-page/help.module.css'
import styles from './channel.module.css'

const ChannelPageView = ({ page }: { page: ChannelPage }) => {
  const channel = channelById[page.id]

  // "Email" is an ordinary word, so it is only capitalised at the start of a line
  const inSentence = page.id === 'email' ? 'email' : channel.name

  // The smallest list, billed yearly: the lowest price anyone can pay for it
  const price = findPlan(page.id, 500, true)
  const others = channelPages.filter(other => other.id !== page.id)

  return (
    <div className={homeStyles.page}>
      <div className={homeStyles.content}>
        <section className={`${homeStyles.section} ${styles.hero}`}>
          <div>
            <p className={homeStyles.eyebrow}>{channel.name}</p>
            <h1 className={styles.title}>{page.heading}</h1>
            <p className={styles.lede}>{page.lede}</p>
            <div className={styles.actions}>
              <Link href='/register' className={styles.primary}>
                Get started free
              </Link>
              <Link href='/pricing' className={styles.secondary}>
                See pricing
              </Link>
            </div>
            <p className={styles.price}>
              {price.plan === 'Free' ? (
                <>
                  <strong>Free to start</strong> on the Free plan, up to 500 subscribers
                </>
              ) : (
                <>
                  From <strong>{price.display}</strong> a month on the {price.plan} plan, for up to 500 subscribers
                  billed yearly
                </>
              )}
            </p>
          </div>
          <div className={`${channelStyles.card} ${styles.picture}`} data-channel={page.id} aria-hidden='true'>
            <div className={channelStyles.visual}>{channelVisuals[page.id]}</div>
            <p>
              <span>Sends through</span> {channel.sendsThrough}
            </p>
          </div>
        </section>

        <section className={`${homeStyles.section} ${homeStyles.sectionBand}`}>
          <p className={homeStyles.eyebrow}>How it works</p>
          <h2 className={homeStyles.heading}>From sign-up to your first {inSentence} campaign</h2>
          <ol className={styles.steps}>
            {page.steps.map((step, index) => (
              <li key={step.title}>
                <b aria-hidden='true'>{index + 1}</b>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className={homeStyles.section}>
          <p className={homeStyles.eyebrow}>What you get</p>
          <h2 className={homeStyles.heading}>What you can do with {inSentence}</h2>
          <ul className={styles.features}>
            {page.features.map(feature => (
              <li key={feature.title}>
                <i className={feature.icon} aria-hidden='true' />
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className={homeStyles.section}>
          <div className={styles.know}>
            <div>
              <p className={homeStyles.eyebrow}>Before you choose</p>
              <h2 className={homeStyles.heading}>Good to know</h2>
            </div>
            <ul>
              {page.know.map(item => (
                <li key={item}>
                  <i className='tabler-check' aria-hidden='true' />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={homeStyles.section}>
          <p className={homeStyles.eyebrow}>Questions</p>
          <h2 className={homeStyles.heading}>{channel.name} questions</h2>
          <div className={`${helpStyles.list} ${styles.faqs}`}>
            {page.faqs.map((faq, index) => (
              <details key={faq.question} open={index === 0}>
                <summary>
                  {faq.question}
                  <i className='tabler-plus' aria-hidden='true' />
                </summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={homeStyles.section}>
          <p className={homeStyles.eyebrow}>Other channels</p>
          <h2 className={homeStyles.heading}>Use it alongside</h2>
          <ul className={styles.others}>
            {others.map(other => (
              <li key={other.id}>
                <Link href={`/${other.slug}`}>
                  <i className={channelById[other.id].icon} aria-hidden='true' />
                  <span>
                    <strong>{other.label}</strong>
                    {channelById[other.id].description}
                  </span>
                  <i className='tabler-arrow-right' aria-hidden='true' />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <GetStarted />
      </div>
    </div>
  )
}

export default ChannelPageView
