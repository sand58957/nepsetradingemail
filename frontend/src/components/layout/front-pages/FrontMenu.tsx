'use client'

// React Imports
import { useEffect } from 'react'

// Next Imports
import Link from 'next/link'

// MUI Imports
import Drawer from '@mui/material/Drawer'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import IconButton from '@mui/material/IconButton'
import Box from '@mui/material/Box'

// Third-party Imports
import classnames from 'classnames'

// Data Imports
import { menuItems, useIsCurrent } from './menuItems'

// Styles Imports
import styles from './styles.module.css'

type Props = {
  /**
   * Which presentation to render. The caller decides, rather than this component
   * measuring the viewport: useMediaQuery cannot run on the server, so it
   * returned false during SSR and every phone received the desktop navigation in
   * its HTML — six links laid out across a 375px screen, on top of the logo,
   * until hydration swapped them for the hamburger. The header now renders both
   * and lets CSS pick, so the first paint is already correct.
   */
  variant: 'inline' | 'drawer'
  isDrawerOpen: boolean
  setIsDrawerOpen: (open: boolean) => void
}

const FrontMenu = (props: Props) => {
  // Props
  const { variant, isDrawerOpen, setIsDrawerOpen } = props

  // Hooks
  const isCurrent = useIsCurrent()
  const isBelowLgScreen = useMediaQuery((theme: Theme) => theme.breakpoints.down('lg'))

  useEffect(() => {
    if (!isBelowLgScreen && isDrawerOpen) {
      setIsDrawerOpen(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBelowLgScreen])

  if (variant === 'drawer') {
    return (
      <Drawer
        variant='temporary'
        anchor='left'
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        // Not keepMounted: the inline nav is already in the DOM at every width, so
        // mounting these links again would duplicate the whole menu.
        ModalProps={{ keepMounted: false }}
        // The drawer renders outside the layout root, so it needs the colour tokens again
        classes={{ paper: styles.root }}
        sx={{ '& .MuiDrawer-paper': { width: ['100%', 320], p: 4, backgroundColor: 'var(--nf-bg)' } }}
      >
        <IconButton
          onClick={() => setIsDrawerOpen(false)}
          aria-label='Close navigation menu'
          sx={{ alignSelf: 'flex-end', width: 44, height: 44, color: 'var(--nf-ink)' }}
        >
          <i className='tabler-x' />
        </IconButton>
        <nav aria-label='Main'>
          {menuItems.map(item => (
            <Box
              key={item.label}
              component={Link}
              href={item.href}
              onClick={() => setIsDrawerOpen(false)}
              sx={{
                display: 'flex',
                alignItems: 'center',
                minHeight: 56,
                px: 2,
                borderBottom: '1px solid var(--nf-line)',
                gap: 3,
                color: isCurrent(item) ? 'var(--nf-link)' : 'var(--nf-ink)',
                fontSize: '1.125rem',
                fontWeight: 500,
                textDecoration: 'none'
              }}
            >
              <i className={item.icon} aria-hidden='true' />
              {item.label}
            </Box>
          ))}
          <Link href='/login' className={styles.drawerLogin} onClick={() => setIsDrawerOpen(false)}>
            Log in
          </Link>
        </nav>
      </Drawer>
    )
  }

  // The logo already links home, so the bar leaves Home to the drawer.
  return (
    <nav aria-label='Main' className={classnames(styles.navLinks, 'max-lg:hidden')}>
      {menuItems
        .filter(item => item.href !== '/')
        .map(item => (
          <Link
            key={item.label}
            href={item.href}
            className={classnames(styles.navLink, { [styles.navLinkActive]: isCurrent(item) })}
          >
            {item.label}
          </Link>
        ))}
    </nav>
  )
}

export default FrontMenu
