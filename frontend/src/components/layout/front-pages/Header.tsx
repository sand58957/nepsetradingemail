'use client'

// React Imports
import { useState } from 'react'

// Next Imports
import Link from 'next/link'

// MUI Imports
import IconButton from '@mui/material/IconButton'

// Third-party Imports
import classnames from 'classnames'

// Component Imports
import Logo from '@components/layout/shared/Logo'
import ModeDropdown from '@components/layout/shared/ModeDropdown'
import BottomBar from './BottomBar'
import FrontMenu from './FrontMenu'

// Util Imports
import { frontLayoutClasses } from '@layouts/utils/layoutClasses'

// Styles Imports
import styles from './styles.module.css'

const Header = () => {
  // States
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  return (
    <>
      <header className={classnames(frontLayoutClasses.header, styles.header)}>
        <div className={classnames(frontLayoutClasses.navbar, styles.navbar)}>
          {/* Both layouts are rendered and CSS chooses between them. Branching on
            useMediaQuery instead put the desktop navigation into the HTML sent
            to phones -- six links across a 375px screen, overlapping the logo --
            until hydration replaced it. */}
          <div className='flex items-center gap-1 lg:hidden'>
            <IconButton
              onClick={() => setIsDrawerOpen(true)}
              className='-mis-2 max-sm:hidden'
              aria-label='Open navigation menu'
            >
              <i className='tabler-menu-2 text-textPrimary' />
            </IconButton>
            <Link href='/' className={styles.brand}>
              <Logo />
            </Link>
          </div>
          <Link href='/' className='hidden lg:block'>
            <Logo />
          </Link>
          <FrontMenu variant='inline' isDrawerOpen={isDrawerOpen} setIsDrawerOpen={setIsDrawerOpen} />
          <FrontMenu variant='drawer' isDrawerOpen={isDrawerOpen} setIsDrawerOpen={setIsDrawerOpen} />
          <div className='flex items-center gap-1 sm:gap-2'>
            <div className={styles.modeSwitch}>
              <ModeDropdown />
            </div>
            <Link href='/login' className={classnames(styles.navLink, 'hidden lg:block')}>
              Log in
            </Link>
            {/* On a phone, signing up is the raised button in the bar at the bottom */}
            <Link href='/login' className={classnames(styles.navLogin, 'sm:hidden')}>
              Log in
            </Link>
            <Link href='/register' className={classnames(styles.navCta, 'max-sm:hidden')}>
              Get started free
            </Link>
          </div>
        </div>
      </header>
      <BottomBar isMenuOpen={isDrawerOpen} onOpenMenu={() => setIsDrawerOpen(true)} />
    </>
  )
}

export default Header
