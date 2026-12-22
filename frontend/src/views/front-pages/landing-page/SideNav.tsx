'use client'

// React Imports
import { useState } from 'react'

// Next Imports
import Link from 'next/link'

// Data Imports
import { channels } from '@/data/landingChannels'

// Styles Imports
import styles from './home.module.css'

const groups = [
  {
    label: 'Channels',
    strong: true,
    links: channels.map(channel => ({ label: channel.name, icon: channel.icon, href: `#channel-${channel.id}` }))
  },
  {
    label: 'What you can do',
    links: [
      { label: 'Message ideas', icon: 'tabler-bulb', href: '#ideas' },
      { label: 'Dashboard', icon: 'tabler-layout-dashboard', href: '#features' },
      { label: 'Reports', icon: 'tabler-chart-bar', href: '#reports' },
      { label: 'Automations', icon: 'tabler-automation', href: '#automations' },
      { label: 'API', icon: 'tabler-code', href: '#api' }
    ]
  },
  {
    label: 'Help and prices',
    links: [
      { label: 'Pricing', icon: 'tabler-tag', href: '#pricing-plans' },
      { label: 'Questions', icon: 'tabler-help-circle', href: '#faq' },
      { label: 'Contact', icon: 'tabler-phone', href: '#contact-us' },
      { label: 'Blog', icon: 'tabler-article', href: '/blog' }
    ]
  }
]

// Wide screens only. Phones and tablets have the same links in the header's menu and
// the sections themselves. Until someone presses the button, the width is up to the
// stylesheet: names on a large screen, icons on a smaller one.
const SideNav = () => {
  // States
  const [open, setOpen] = useState<boolean | null>(null)

  const toggle = () => setOpen(open === null ? window.innerWidth < 1360 : !open)

  return (
    <aside className={styles.rail} data-side-menu data-rail={open === null ? undefined : open ? 'open' : 'closed'}>
      <button type='button' className={styles.railToggle} onClick={toggle} aria-label='Show or hide menu names'>
        <i className='tabler-menu-2' aria-hidden='true' />
      </button>
      <nav aria-label='On this page' className={styles.railNav}>
        {groups.map(group => (
          <ul key={group.label} aria-label={group.label} data-strong={group.strong}>
            {group.links.map(link => (
              <li key={link.label}>
                <Link href={link.href} title={link.label}>
                  <i className={link.icon} aria-hidden='true' />
                  <span>{link.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        ))}
      </nav>
    </aside>
  )
}

export default SideNav
