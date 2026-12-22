// Next Imports
import Link from 'next/link'

// Image Imports
import nightAvif from '@assets/images/landing/closing.avif'
import nightWebp from '@assets/images/landing/closing.webp'

// Component Imports
import CardRow from './CardRow'

// Styles Imports
import homeStyles from './home.module.css'
import styles from './promos.module.css'

const Promos = () => {
  return (
    <section className={homeStyles.section} aria-label='Ways to use Nepal Fillings'>
      <CardRow label='Ways to use Nepal Fillings' className={styles.promos}>
        <li className={styles.promo} data-look='night'>
          <picture>
            <source type='image/avif' srcSet={nightAvif.src} />
            <img src={nightWebp.src} alt='' loading='lazy' decoding='async' />
          </picture>
          <div className={styles.promoText}>
            <h3>Dashain offers</h3>
            <p>Write them today and choose the day they go out</p>
            <Link href='#ideas'>See message ideas</Link>
          </div>
        </li>

        <li className={styles.promo} data-look='green'>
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

        <li className={styles.promo} data-look='sky'>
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
