'use client'

// Image Imports
import dayAvif from '@assets/images/landing/hero-day.avif'
import dayWebp from '@assets/images/landing/hero-day.webp'
import dayPhoneAvif from '@assets/images/landing/hero-day-phone.avif'
import dayPhoneWebp from '@assets/images/landing/hero-day-phone.webp'
import nightAvif from '@assets/images/landing/hero-night.avif'
import nightWebp from '@assets/images/landing/hero-night.webp'
import nightPhoneAvif from '@assets/images/landing/hero-night-phone.avif'
import nightPhoneWebp from '@assets/images/landing/hero-night-phone.webp'

// Hook Imports
import { useSettings } from '@core/hooks/useSettings'

// Style Imports
import styles from './Scenery.module.css'

const PHONE = '(max-width: 479px)'

const pictures = [
  { time: 'day', avif: dayAvif, webp: dayWebp, phoneAvif: dayPhoneAvif, phoneWebp: dayPhoneWebp },
  { time: 'night', avif: nightAvif, webp: nightWebp, phoneAvif: nightPhoneAvif, phoneWebp: nightPhoneWebp }
]

type Props = {
  className?: string

  /** The picture is the first thing people see: load it ahead of the scripts */
  priority?: boolean
}

// The mountains, by day in light mode and by night in dark mode. Real images rather than
// CSS backgrounds: the browser finds them sooner, and skips the one that isn't showing
// because hidden images that load lazily are never fetched.
const Scenery = ({ className, priority }: Props) => {
  const { settings } = useSettings()

  return (
    <div className={`${styles.root} ${className ?? ''}`} aria-hidden='true'>
      {pictures.map(({ time, avif, webp, phoneAvif, phoneWebp }) => {
        const first = priority && (settings.mode === 'dark') === (time === 'night')

        return (
          <picture key={time} className={styles[time]}>
            <source media={PHONE} type='image/avif' srcSet={phoneAvif.src} />
            <source media={PHONE} type='image/webp' srcSet={phoneWebp.src} />
            <source type='image/avif' srcSet={avif.src} />
            <img
              src={webp.src}
              alt=''
              decoding='async'
              loading={first ? 'eager' : 'lazy'}
              fetchPriority={first ? 'high' : undefined}
            />
          </picture>
        )
      })}
    </div>
  )
}

export default Scenery
