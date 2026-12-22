// Next Imports
import Link from 'next/link'

// Image Imports
import closingAvif from '@assets/images/landing/closing.avif'
import closingWebp from '@assets/images/landing/closing.webp'
import closingPhoneAvif from '@assets/images/landing/hero-night-phone.avif'
import closingPhoneWebp from '@assets/images/landing/hero-night-phone.webp'

// Styles Imports
import styles from './home.module.css'

const GetStarted = () => {
  return (
    <section className={styles.closing}>
      {/* An image element rather than a CSS background, so it loads only once someone scrolls near it */}
      <picture>
        <source media='(max-width: 767px)' type='image/avif' srcSet={closingPhoneAvif.src} />
        <source media='(max-width: 767px)' type='image/webp' srcSet={closingPhoneWebp.src} />
        <source type='image/avif' srcSet={closingAvif.src} />
        <img src={closingWebp.src} alt='' loading='lazy' decoding='async' />
      </picture>
      <h2>Start with your first 500 subscribers</h2>
      <p>It’s free, and you can upgrade when your list grows.</p>
      <Link href='/register' className={styles.buttonGold}>
        Get started free
      </Link>
    </section>
  )
}

export default GetStarted
