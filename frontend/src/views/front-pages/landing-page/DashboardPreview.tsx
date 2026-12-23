// React Imports
import { useEffect, useRef, useState } from 'react'
import type { FocusEvent } from 'react'

// Next Imports
import dynamic from 'next/dynamic'
import Link from 'next/link'

// Third-party Imports
import classnames from 'classnames'

// Component Imports
import AppLogo, { bubblePath } from '@core/svg/Logo'
import Logo from '@components/layout/shared/Logo'

// Config Imports
import { channels, getChannel } from '@configs/channels'

// Data Imports
import { sampleShop } from '@/data/landingDashboard'

// Styles Imports
import bar from '@components/layout/vertical/BottomBar.module.css'
import styles from './preview.module.css'

// The real screen and its charts are for whoever scrolls this far
const SampleDashboard = dynamic(() => import('./SampleDashboard'), { ssr: false })

// Nobody is signed in here, so a page of the dashboard leads to where this page explains it
const linkTo = (page: string) => {
  const channel = channels.find(({ home }) => page.startsWith(home))

  if (channel?.id === 'phone-sms') return '#channels'

  return `#channel-${channel?.id ?? 'email'}`
}

const quick = (['sms', 'whatsapp', 'email'] as const).map(getChannel)

const DashboardPreview = () => {
  // States
  const [near, setNear] = useState(false)
  const [open, setOpen] = useState(false)

  // Refs
  const frame = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!frame.current) return

    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), {
      rootMargin: '900px 0px'
    })

    observer.observe(frame.current)

    return () => observer.disconnect()
  }, [])

  // Someone going through it with the keyboard shouldn't land on something they can't see
  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    const edge = event.currentTarget.getBoundingClientRect().bottom - 96

    if (!open && event.target.getBoundingClientRect().bottom > edge && !event.target.closest('[data-bar]')) {
      setOpen(true)
    }
  }

  const toggle = () => {
    if (open) frame.current?.scrollIntoView({ block: 'start' })
    setOpen(!open)
  }

  return (
    <figure className={styles.figure}>
      <div className={styles.frame}>
        <div
          ref={frame}
          id='dashboard-example'
          className={styles.window}
          data-open={open || undefined}
          onFocus={handleFocus}
        >
          <div className={styles.side}>
            <div className={styles.sideLogo} aria-hidden='true'>
              <Logo />
              <i className='tabler-layout-sidebar-left-collapse' />
            </div>
            <ul aria-label='The dashboard’s menu'>
              <li>
                <span data-current>
                  <i className='tabler-home' aria-hidden='true' />
                  Home
                </span>
              </li>
              <li className={styles.sideLabel}>Channels</li>
              {channels.map(channel => (
                <li key={channel.id}>
                  <Link href={linkTo(channel.home)}>
                    <i className={channel.icon} aria-hidden='true' />
                    {channel.name}
                    <i className='tabler-chevron-right' aria-hidden='true' />
                  </Link>
                </li>
              ))}
              <li className={styles.sideLabel}>Account</li>
              <li>
                <Link href='/register'>
                  <i className='tabler-user' aria-hidden='true' />
                  Profile
                </Link>
              </li>
              <li>
                <Link href='#api'>
                  <i className='tabler-key' aria-hidden='true' />
                  API keys
                </Link>
              </li>
            </ul>
          </div>

          <div className={styles.main}>
            <div className={styles.top}>
              <div className={styles.account} aria-hidden='true'>
                <b>{sampleShop.initials}</b>
                <span>
                  <strong>{sampleShop.name}</strong>
                  {sampleShop.plan}
                </span>
                <i className='tabler-chevron-down' />
              </div>
              <div className={styles.search} aria-hidden='true'>
                <i className='tabler-search' />
                <span>Search pages</span>
              </div>
              <i className='tabler-sun' aria-hidden='true' />
              <Link href='/register' className={styles.create}>
                <i className='tabler-plus' aria-hidden='true' />
                New campaign
              </Link>
              <b className={styles.person} aria-hidden='true'>
                {sampleShop.person}
              </b>
            </div>
            <div className={styles.screen}>
              {near ? <SampleDashboard linkTo={linkTo} /> : <div className={styles.waiting} />}
            </div>
          </div>

          {/* What a phone has instead of the side menu */}
          <div className={classnames(bar.bar, styles.bar)} data-bar>
            <ul>
              <li>
                <span aria-current='page'>
                  <i className='tabler-home' aria-hidden='true' />
                  Home
                </span>
              </li>
              {quick.slice(0, 2).map(channel => (
                <li key={channel.id}>
                  <Link href={linkTo(channel.home)}>
                    <i className={channel.icon} aria-hidden='true' />
                    {channel.name}
                  </Link>
                </li>
              ))}
            </ul>
            <Link href='/register' className={bar.send} aria-label='Send a campaign'>
              <span className={bar.mark}>
                <svg viewBox='0 0 100 100' aria-hidden='true'>
                  <path d={bubblePath} />
                </svg>
                <AppLogo />
              </span>
              Send
            </Link>
            <ul>
              {quick.slice(2).map(channel => (
                <li key={channel.id}>
                  <Link href={linkTo(channel.home)}>
                    <i className={channel.icon} aria-hidden='true' />
                    {channel.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link href='/register'>
                  <i className='tabler-user' aria-hidden='true' />
                  Account
                </Link>
              </li>
              <li>
                <Link href='#channels'>
                  <i className='tabler-menu-2' aria-hidden='true' />
                  Menu
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
      <figcaption>
        <button type='button' aria-expanded={open} aria-controls='dashboard-example' onClick={toggle}>
          {open ? 'Show less' : 'Show the whole dashboard'}
          <i className={open ? 'tabler-chevron-up' : 'tabler-chevron-down'} aria-hidden='true' />
        </button>
        <span>The real dashboard, with a made-up shop’s numbers. Choose a period or point at a chart.</span>
      </figcaption>
    </figure>
  )
}

export default DashboardPreview
