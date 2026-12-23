// Third-party Imports
import classnames from 'classnames'

// Component Imports
import Link from '@components/Link'
import Logo from '@components/layout/shared/Logo'
import RidgeLines from '@components/layout/shared/RidgeLines'

// Util Imports
import { frontLayoutClasses } from '@layouts/utils/layoutClasses'

// Styles Imports
import frontCommonStyles from '@views/front-pages/styles.module.css'
import styles from './styles.module.css'

type FooterLink = { label: string; href: string; external?: boolean }

const columns: { heading: string; links: FooterLink[] }[] = [
  {
    heading: 'Platform',
    links: [
      { label: 'Features', href: '/#features' },
      { label: 'Pricing', href: '/pricing' },
      { label: 'FAQ', href: '/#faq' },
      { label: 'Blog', href: '/blog' },
      { label: 'About', href: '/about' },
      { label: 'Get started free', href: '/register' }
    ]
  },
  {
    // Each link goes to that channel's own row on the homepage.
    heading: 'Channels',
    links: [
      { label: 'Email marketing', href: '/#channel-email' },
      { label: 'Telegram marketing', href: '/#channel-telegram' },
      { label: 'WhatsApp marketing', href: '/#channel-whatsapp' },
      { label: 'SMS marketing', href: '/#channel-sms' },
      { label: 'Messenger marketing', href: '/#channel-messenger' }
    ]
  },
  {
    heading: 'Company',
    links: [
      { label: 'Contact us', href: '/#contact-us' },
      { label: 'Privacy policy', href: '/privacy' },
      { label: 'Terms of service', href: '/terms' },
      { label: 'admin@nepalfillings.com', href: 'mailto:admin@nepalfillings.com' },
      { label: 'nepsetrading.com', href: 'https://nepsetrading.com', external: true }
    ]
  }
]

const Footer = () => {
  return (
    <footer className={classnames(frontLayoutClasses.footer, styles.footer)}>
      <RidgeLines className={styles.footerLines} />
      <div className={frontCommonStyles.layoutSpacing}>
        <div className={styles.footerGrid}>
          <div className={styles.footerBrand}>
            <Link href='/'>
              <Logo color='var(--nf-ink)' />
            </Link>
            <p>Email, SMS, WhatsApp, Telegram and Messenger campaigns for businesses in Nepal.</p>
          </div>
          {columns.map(column => (
            <nav key={column.heading} aria-label={column.heading}>
              <h2 className={styles.footerHeading}>{column.heading}</h2>
              <ul className={styles.footerList}>
                {column.links.map(link => (
                  <li key={link.label}>
                    <Link href={link.href} target={link.external ? '_blank' : undefined}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className={styles.footerBottom}>
          <span>
            {`© ${new Date().getFullYear()} `}
            <Link href='https://nepsetrading.com' target='_blank'>
              Marketminds Investment Group Pvt Ltd
            </Link>
            . All rights reserved.
          </span>
          <div className={styles.footerSocial}>
            <Link
              href='https://www.facebook.com/profile.php?id=100063477431390'
              target='_blank'
              aria-label='Nepal Fillings on Facebook'
            >
              <i className='tabler-brand-facebook-filled text-lg' />
            </Link>
            <Link href='https://t.me/nepsemarket_alert_bot' target='_blank' aria-label='Nepal Fillings on Telegram'>
              <i className='tabler-brand-telegram text-lg' />
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Footer
