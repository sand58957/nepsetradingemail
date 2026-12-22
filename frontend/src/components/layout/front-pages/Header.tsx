'use client'

// React Imports
import { useState } from 'react'

// Next Imports
import Link from 'next/link'

// MUI Imports
import IconButton from '@mui/material/IconButton'
import useScrollTrigger from '@mui/material/useScrollTrigger'

// Third-party Imports
import classnames from 'classnames'

// Component Imports
import Logo from '@components/layout/shared/Logo'
import ModeDropdown from '@components/layout/shared/ModeDropdown'
import FrontMenu from './FrontMenu'

// Util Imports
import { frontLayoutClasses } from '@layouts/utils/layoutClasses'

// Styles Imports
import frontCommonStyles from '@views/front-pages/styles.module.css'
import styles from './styles.module.css'

const Header = () => {
  // States
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  // Detect window scroll
  const trigger = useScrollTrigger({
    threshold: 0,
    disableHysteresis: true
  })

  return (
    <header className={classnames(frontLayoutClasses.header, styles.header, { [styles.headerScrolled]: trigger })}>
      <div className={classnames(frontLayoutClasses.navbar, styles.navbar, frontCommonStyles.layoutSpacing)}>
        {/* Both layouts are rendered and CSS chooses between them. Branching on
            useMediaQuery instead put the desktop navigation into the HTML sent
            to phones -- six links across a 375px screen, overlapping the logo --
            until hydration replaced it. */}
        <div className='flex items-center gap-1 lg:hidden'>
          <IconButton onClick={() => setIsDrawerOpen(true)} className='-mis-2' aria-label='Open navigation menu'>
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
          {/* On a phone the bar has room for one button. Signing up is what a
              first-time visitor is here to do, so it gets it; Log in is one tap
              away in the drawer. */}
          <Link href='/register' className={styles.navCta}>
            <span className='sm:hidden'>Sign up</span>
            <span className='hidden sm:inline'>Get started free</span>
          </Link>
        </div>
      </div>
    </header>
  )
}

export default Header
