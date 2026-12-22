// React Imports
import { useEffect, useRef, useState } from 'react'

// Next Imports
import Link from 'next/link'

// Data Imports
import { channels } from '@/data/landingChannels'
import type { ChannelId } from '@/data/landingChannels'
import { ADVANCED_MAX_SUBSCRIBERS, findPlan, subscriberTiers } from '@/data/landingPlans'

// Styles Imports
import styles from './hero.module.css'

const icons: Record<ChannelId, string> = {
  email: 'tabler-mail-filled',
  telegram: 'tabler-brand-telegram',
  whatsapp: 'tabler-brand-whatsapp',
  sms: 'tabler-message-2-filled',
  messenger: 'tabler-brand-messenger-filled'
}

// What someone should know about a channel before they sign up for it
const notes: Record<ChannelId, string> = {
  email: 'The free plan sends 12,000 emails a month.',
  telegram: 'People join your list through your own Telegram bot.',
  whatsapp: 'Sends from a number you link by QR code. This is not Meta’s official Business API.',
  sms: 'Sends through your own Aakash SMS account, and you pay Aakash SMS for the messages.',
  messenger: 'Sends through your Facebook Page.'
}

const MORE = ADVANCED_MAX_SUBSCRIBERS + 1

const PlanFinder = () => {
  // States
  const [channel, setChannel] = useState<ChannelId>('email')
  const [people, setPeople] = useState(500)
  const [annual, setAnnual] = useState(true)

  // Refs
  const channelsRef = useRef<HTMLFieldSetElement>(null)
  const peopleRef = useRef<HTMLSelectElement>(null)
  const billingRef = useRef<HTMLSelectElement>(null)

  // Someone on a slow phone can choose before React has started, and Firefox puts old choices back on
  // reload. The browser holds the choices (hence the default values below), so take them up from there.
  useEffect(() => {
    const picked = channelsRef.current?.querySelector<HTMLInputElement>('input:checked')

    if (picked) setChannel(picked.value as ChannelId)
    if (peopleRef.current) setPeople(Number(peopleRef.current.value))
    if (billingRef.current) setAnnual(billingRef.current.value === 'yearly')
  }, [])

  const found = findPlan(channel, people, annual)
  const priced = found.plan === 'Growing Business' || found.plan === 'Advanced'

  return (
    <div className={styles.finder} role='group' aria-label='Find your price'>
      <fieldset ref={channelsRef} className={styles.tabs}>
        <legend>Channel</legend>
        {channels.map(item => (
          <label key={item.id} className={styles.tab}>
            <input
              type='radio'
              name='channel'
              value={item.id}
              defaultChecked={item.id === 'email'}
              onChange={() => setChannel(item.id)}
            />
            <i className={icons[item.id]} aria-hidden='true' />
            <span>{item.name}</span>
          </label>
        ))}
      </fieldset>

      <div className={styles.bar}>
        <label className={styles.field}>
          <i className='tabler-users' aria-hidden='true' />
          <span>
            <small>Subscribers</small>
            <select ref={peopleRef} defaultValue={500} onChange={event => setPeople(Number(event.target.value))}>
              {subscriberTiers.map(tier => (
                <option key={tier.subscribers} value={tier.subscribers}>
                  Up to {tier.label}
                </option>
              ))}
              <option value={MORE}>More than 200,000</option>
            </select>
          </span>
        </label>

        <label className={styles.field}>
          <i className='tabler-calendar-event' aria-hidden='true' />
          <span>
            <small>Billing</small>
            <select
              ref={billingRef}
              defaultValue='yearly'
              onChange={event => setAnnual(event.target.value === 'yearly')}
            >
              <option value='yearly'>Yearly</option>
              <option value='monthly'>Monthly</option>
            </select>
          </span>
          {annual && priced && <b className={styles.saving}>Save 15%</b>}
        </label>

        <p className={styles.result} aria-live='polite'>
          <i className='tabler-tag' aria-hidden='true' />
          <span>
            <small>{found.plan} plan</small>
            <strong>
              {found.display}
              {found.perMonth && <em>/month</em>}
            </strong>
          </span>
        </p>

        {found.plan === 'Enterprise' ? (
          <Link href='/#contact-us' className={styles.go}>
            Contact us
          </Link>
        ) : (
          <Link href='/register' className={styles.go}>
            Get started
          </Link>
        )}
      </div>

      <div className={styles.finderFoot}>
        <p>{notes[channel]}</p>
        <Link href='#pricing-plans'>Compare all plans</Link>
      </div>
    </div>
  )
}

export default PlanFinder
