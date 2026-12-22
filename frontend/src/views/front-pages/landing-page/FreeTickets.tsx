// Next Imports
import Link from 'next/link'

// Component Imports
import CardRow from './CardRow'

// Styles Imports
import styles from './home.module.css'

// What the Free plan includes: keep in step with the pricing section
const tickets = [
  { big: '500', text: 'subscribers on your list', icon: 'tabler-users' },
  { big: '12,000', text: 'emails every month', icon: 'tabler-mail-filled' },
  { big: 'Telegram', text: 'campaigns through your bot', icon: 'tabler-brand-telegram' },
  { big: 'Automations', text: 'and ready email templates', icon: 'tabler-automation' }
]

const FreeTickets = () => {
  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>Free when you sign up</h2>
      <CardRow label='Included in the free plan' className={styles.tickets}>
        <li className={styles.ticketLead}>
          <p>Start without paying anything</p>
          <Link href='/register' className={styles.button}>
            Sign up free
          </Link>
        </li>
        {tickets.map(ticket => (
          <li key={ticket.big} className={styles.ticket}>
            <p>
              <strong>{ticket.big}</strong>
              {ticket.text}
            </p>
            <i className={ticket.icon} aria-hidden='true' />
          </li>
        ))}
      </CardRow>
    </section>
  )
}

export default FreeTickets
