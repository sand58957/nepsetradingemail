'use client'

// React Imports
import { useState } from 'react'

// Next Imports
import Link from 'next/link'
import { useParams, usePathname } from 'next/navigation'

// MUI Imports
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'

// Component Imports
import AppLogo, { bubblePath } from '@core/svg/Logo'

// Config Imports
import { channels, getChannel } from '@configs/channels'
import type { ChannelId } from '@configs/channels'

// Hook Imports
import useVerticalNav from '@menu/hooks/useVerticalNav'

// Style Imports
import styles from './BottomBar.module.css'

type Item = { label: string; icon: string; href: string; covers: string[] }

const channelItem = (id: ChannelId): Item => {
  const { name, icon, home, pages } = getChannel(id)

  return { label: name, icon, href: home, covers: pages.map(page => page.covers ?? page.href) }
}

const before: Item[] = [
  { label: 'Home', icon: 'tabler-home', href: '/dashboards', covers: [] },
  channelItem('sms'),
  channelItem('whatsapp')
]

const after: Item[] = [
  channelItem('email'),
  { label: 'Account', icon: 'tabler-user', href: '/pages/user-profile', covers: ['/pages/user-profile'] }
]

// The bar at the bottom of the screen on phones. CSS hides it from 600px up, where the side menu has room.
const BottomBar = () => {
  // States
  const [sending, setSending] = useState(false)

  // Hooks
  const { lang: locale } = useParams()
  const { toggleVerticalNav, isToggled } = useVerticalNav()
  const path = usePathname().replace(/^\/[a-z]{2}(?=\/)/, '')

  const isCurrent = ({ href, covers }: Item) =>
    path === href || covers.some(base => path === base || path.startsWith(`${base}/`))

  const link = (item: Item) => (
    <li key={item.href}>
      <Link href={`/${locale}${item.href}`} aria-current={isCurrent(item) ? 'page' : undefined}>
        <i className={item.icon} aria-hidden='true' />
        {item.label}
      </Link>
    </li>
  )

  return (
    <>
      <nav className={styles.bar} aria-label='Quick links'>
        <ul>{before.map(link)}</ul>
        <button
          type='button'
          className={styles.send}
          aria-label='Send a campaign'
          aria-haspopup='dialog'
          aria-expanded={sending}
          onClick={() => setSending(true)}
        >
          <span className={styles.mark}>
            <svg viewBox='0 0 100 100' aria-hidden='true'>
              <path d={bubblePath} />
            </svg>
            <AppLogo />
          </span>
          Send
        </button>
        <ul>
          {after.map(link)}
          <li>
            <button type='button' aria-expanded={Boolean(isToggled)} onClick={() => toggleVerticalNav(true)}>
              <i className='tabler-menu-2' aria-hidden='true' />
              Menu
            </button>
          </li>
        </ul>
      </nav>

      <Drawer
        anchor='bottom'
        open={sending}
        onClose={() => setSending(false)}
        slotProps={{ paper: { className: styles.sheet, 'aria-labelledby': 'send-sheet-title' } }}
      >
        <div className={styles.sheetHead}>
          <h2 id='send-sheet-title'>Send a campaign</h2>
          <IconButton aria-label='Close' onClick={() => setSending(false)}>
            <i className='tabler-x' />
          </IconButton>
        </div>
        <ul className={styles.channels}>
          {channels.map(channel => (
            <li key={channel.id}>
              <Link href={`/${locale}${channel.createHref}`} onClick={() => setSending(false)}>
                <i className={channel.icon} aria-hidden='true' />
                <span>
                  <strong>{channel.name}</strong>
                  {channel.createHint}
                </span>
                <i className='tabler-chevron-right' aria-hidden='true' />
              </Link>
            </li>
          ))}
        </ul>
      </Drawer>
    </>
  )
}

export default BottomBar
