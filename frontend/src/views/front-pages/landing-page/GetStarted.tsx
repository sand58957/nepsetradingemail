// Next Imports
import Link from 'next/link'

// Third-party Imports
import classnames from 'classnames'

// Image Imports
import closingAvif from '@assets/images/landing/closing.avif'
import closingWebp from '@assets/images/landing/closing.webp'
import closingPhoneAvif from '@assets/images/landing/hero-night-phone.avif'
import closingPhoneWebp from '@assets/images/landing/hero-night-phone.webp'

// Styles Imports
import styles from './styles.module.css'
import frontCommonStyles from '@views/front-pages/styles.module.css'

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
      <div className={frontCommonStyles.layoutSpacing}>
        <h2 className={styles.title}>Start with your first 500 subscribers</h2>
        <p>It’s free, and you can upgrade when your list grows.</p>
        <Link href='/register' className={classnames(styles.button, styles.buttonPrimary)}>
          Get started free
        </Link>
      </div>
    </section>
  )
}

export default GetStarted
