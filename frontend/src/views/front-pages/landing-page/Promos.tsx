// Next Imports
import Link from 'next/link'

// Component Imports
import RidgeLines from '@components/layout/shared/RidgeLines'
import CardRow from './CardRow'

// Styles Imports
import homeStyles from './home.module.css'
import styles from './promos.module.css'

// Dashain is when the sky fills with kites
const Kites = () => (
  <svg viewBox='0 0 200 192' className={styles.kites} aria-hidden='true' fill='none'>
    <path d='M118 84C104 118 122 146 96 192' stroke='#fff' strokeOpacity='0.7' />
    <path d='M46 130C52 152 40 170 48 192' stroke='#fff' strokeOpacity='0.5' />
    <g transform='rotate(16 128 52)'>
      <path d='M128 8v88L84 52Z' fill='#f2a600' />
      <path d='M128 8v88l44-44Z' fill='#fff' />
      <path d='M128 8v88M84 52q44-22 88 0' stroke='#0b1f4b' strokeWidth='1.5' />
      <path d='m128 96-9 15h18Z' fill='#f2a600' />
    </g>
    <g transform='rotate(-14 42 110)'>
      <path d='M42 86v48l-24-24Z' fill='#fff' />
      <path d='M42 86v48l24-24Z' fill='#57ad76' />
      <path d='M42 86v48M18 110q24-12 48 0' stroke='#0b1f4b' strokeWidth='1.25' />
      <path d='m42 134-5 8h10Z' fill='#57ad76' />
    </g>
  </svg>
)

const Promos = () => {
  return (
    <section className={homeStyles.section} aria-label='Ways to use Nepal Fillings'>
      <CardRow label='Ways to use Nepal Fillings' className={styles.promos}>
        <li className={styles.promo} data-look='festival'>
          <RidgeLines className={styles.lines} />
          <Kites />
          <div className={styles.promoText}>
            <h3>Dashain offers</h3>
            <p>Write them today and choose the day they go out</p>
            <Link href='#ideas'>See message ideas</Link>
          </div>
        </li>

        <li className={styles.promo} data-look='whatsapp'>
          <div className={styles.chatArt} aria-hidden='true'>
            <span>Is the blue kurta still there?</span>
            <span>
              Yes! We’ve kept one for you <i className='tabler-checks' />
            </span>
            <span>Coming at 5</span>
          </div>
          <div className={styles.promoText}>
            <h3>WhatsApp, from your own number</h3>
            <p>Link it with a QR code</p>
            <Link href='#channel-whatsapp'>See WhatsApp</Link>
          </div>
        </li>

        <li className={styles.promo} data-look='api'>
          <div className={styles.codeArt} aria-hidden='true'>
            <b>
              POST <span>/api/v1/sms/send</span>
            </b>
            <code>
              {'{'}
              <br />
              &nbsp; <i>&quot;to&quot;</i>: &quot;9812345678&quot;,
              <br />
              &nbsp; <i>&quot;message&quot;</i>: &quot;Order shipped&quot;
              <br />
              {'}'}
            </code>
          </div>
          <div className={styles.promoText}>
            <h3>Send from your own website</h3>
            <p>One API for SMS, WhatsApp, email and Messenger</p>
            <Link href='#api'>See the API</Link>
          </div>
        </li>
      </CardRow>
    </section>
  )
}

export default Promos
