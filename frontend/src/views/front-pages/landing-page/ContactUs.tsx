// Hook Imports
import { useSectionInView } from '@/hooks/useSectionInView'

// Styles Imports
import homeStyles from './home.module.css'
import styles from './help.module.css'

const phones = [
  { label: '+977-9802348957', tel: '+9779802348957' },
  { label: '+977-9709066517', tel: '+9779709066517' },
  { label: '+977-9709066745', tel: '+9779709066745' },
  { label: '+977-9708072951', tel: '+9779708072951' },
  { label: '+977-9802363869', tel: '+9779802363869' },
  { label: '01-5253221', tel: '+97715253221' }
]

const emails = ['admin@nepalfillings.com', 'admin@nepsetrading.com']

const ContactUs = () => {
  // Hooks
  const ref = useSectionInView<HTMLElement>()

  return (
    <section id='contact-us' ref={ref} className={homeStyles.section}>
      <p className={homeStyles.eyebrow}>Contact</p>
      <h2 className={homeStyles.heading}>Talk to us</h2>
      <p className={homeStyles.lede}>Upgrade your plan, buy API credits, or get help setting up a channel.</p>
      {/* No message form: the old one posted nowhere, so every enquiry was lost
          while looking sent. Add one only when it reaches an inbox someone reads. */}
      <div className={styles.contact}>
        <div>
          <i className='tabler-phone' aria-hidden='true' />
          <h3>Call</h3>
          <ul className={styles.phones}>
            {phones.map(phone => (
              <li key={phone.tel}>
                <a href={`tel:${phone.tel}`}>{phone.label}</a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <i className='tabler-mail' aria-hidden='true' />
          <h3>Email</h3>
          <ul>
            {emails.map(email => (
              <li key={email}>
                <a href={`mailto:${email}?subject=Nepal%20Fillings%20enquiry`}>{email}</a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <i className='tabler-map-pin' aria-hidden='true' />
          <h3>Visit</h3>
          <p>
            Koteshwor, Kathmandu, Nepal
            <br />
            Near Rastriya Banijya Bank, Koteshwor
          </p>
        </div>
      </div>
    </section>
  )
}

export default ContactUs
