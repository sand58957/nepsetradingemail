// Third-party Imports
import classnames from 'classnames'

// Hook Imports
import { useSectionInView } from '@/hooks/useSectionInView'

// Styles Imports
import styles from './styles.module.css'
import frontCommonStyles from '@views/front-pages/styles.module.css'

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
    <section id='contact-us' ref={ref} className={styles.section}>
      <div className={classnames(styles.split, frontCommonStyles.layoutSpacing)}>
        <div>
          <h2 className={styles.title}>Talk to us</h2>
          <p className={styles.lede}>
            Upgrade your plan, buy API credits, or get help setting up a channel. Call or send an email.
          </p>
          <a href='tel:+9779802348957' className={styles.phoneSign}>
            980-2348957
          </a>
          {/* No message form: the old one posted nowhere, so every enquiry was lost
              while looking sent. Add one only when it reaches an inbox someone reads. */}
          <div className={styles.actions}>
            <a
              href='mailto:admin@nepalfillings.com?subject=Nepal%20Fillings%20enquiry'
              className={classnames(styles.button, styles.buttonSecondary)}
            >
              <i className='tabler-mail' aria-hidden='true' />
              Send an email
            </a>
          </div>
        </div>
        <dl className={styles.contact}>
          <div>
            <dt>Phone</dt>
            <dd className={styles.phones}>
              {phones.map(phone => (
                <a key={phone.tel} href={`tel:${phone.tel}`}>
                  {phone.label}
                </a>
              ))}
            </dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>
              {emails.map(email => (
                <a key={email} href={`mailto:${email}`}>
                  {email}
                </a>
              ))}
            </dd>
          </div>
          <div>
            <dt>Office</dt>
            <dd>
              Koteshwor, Kathmandu, Nepal
              <br />
              Near Rastriya Banijya Bank, Koteshwor
            </dd>
          </div>
        </dl>
      </div>
    </section>
  )
}

export default ContactUs
