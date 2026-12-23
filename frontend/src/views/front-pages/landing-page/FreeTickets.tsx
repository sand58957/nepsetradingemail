// React Imports
import type { ReactNode } from 'react'

// Next Imports
import Link from 'next/link'

// Component Imports
import RidgeLines from '@components/layout/shared/RidgeLines'

// Styles Imports
import homeStyles from './home.module.css'
import styles from './pass.module.css'

// Each part of the ticket draws what it gives: 500 people are 500 dots (twelve rows of 42, less four),
// and 12,000 emails are twelve envelopes
const people = (
  <svg viewBox='0 0 168 48' width='168' height='48'>
    <pattern id='pass-person' width='4' height='4' patternUnits='userSpaceOnUse'>
      <circle cx='2' cy='2' r='1.3' fill='currentColor' />
    </pattern>
    <path d='M0 0h168v44h-16v4H0Z' fill='url(#pass-person)' />
  </svg>
)

const emails = (
  <svg
    viewBox='0 0 152 40'
    width='152'
    height='40'
    fill='none'
    stroke='currentColor'
    strokeWidth='1.5'
    strokeLinejoin='round'
  >
    {Array.from({ length: 12 }, (_, index) => (
      <path
        key={index}
        d='M.75 2.75h20.5v13.5H.75ZM.75 3.5 11 10.5 21.25 3.5'
        transform={`translate(${(index % 6) * 26} ${index < 6 ? 0 : 21})`}
      />
    ))}
  </svg>
)

const chat = (
  <span className={styles.chat}>
    <span>/start</span>
    <span>You’re subscribed</span>
  </span>
)

const steps = (
  <span className={styles.steps}>
    <i className='tabler-user-plus' />
    <b />
    <i className='tabler-mail' />
    <b />
    <i className='tabler-clock' />
    <b />
    <i className='tabler-mail' />
  </span>
)

// What the Free plan includes: keep in step with the pricing section
const parts: { big: string; text: string; art: ReactNode }[] = [
  { big: '500', text: 'subscribers on your list', art: people },
  { big: '12,000', text: 'emails every month', art: emails },
  { big: 'Telegram', text: 'campaigns through your bot', art: chat },
  { big: 'Automations', text: 'and ready email templates', art: steps }
]

const FreeTickets = () => {
  return (
    <section className={homeStyles.section}>
      <h2 className={homeStyles.heading}>Free when you sign up</h2>
      <div className={styles.pass}>
        <div className={styles.lead}>
          <RidgeLines className={styles.lines} />
          <p>Start without paying anything</p>
          <Link href='/register'>Sign up free</Link>
        </div>
        <ul aria-label='Included in the free plan'>
          {parts.map(part => (
            <li key={part.big}>
              <span className={styles.art} aria-hidden='true'>
                {part.art}
              </span>
              <p>
                <strong>{part.big}</strong>
                {part.text}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default FreeTickets
