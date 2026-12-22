// React Imports
import type { ReactNode } from 'react'

// Next Imports
import Link from 'next/link'
import { Public_Sans } from 'next/font/google'

// Component Imports
import AppLogo from '@core/svg/Logo'

// Config Imports
import themeConfig from '@configs/themeConfig'

// Style Imports
import styles from './MessagePage.module.css'

type Props = {
  code: string
  title: string
  description: string
  children?: ReactNode
}

const publicSans = Public_Sans({ subsets: ['latin'], display: 'swap' })

// The page people land on when there is nothing else to show: not found, no access.
// Next.js sends the not-found page along with every other page, so this one stays
// clear of the theme and of client code.
const MessagePage = ({ code, title, description, children }: Props) => (
  <main className={`${styles.root} ${publicSans.className}`}>
    <Link href='/' className={styles.brand}>
      <AppLogo />
      {themeConfig.templateName}
    </Link>
    <div className={styles.message}>
      <p className={styles.code}>{code}</p>
      <h1>{title}</h1>
      <p>{description}</p>
      <Link href='/' className={styles.button}>
        Go to the home page
      </Link>
      {children}
    </div>
  </main>
)

export default MessagePage
