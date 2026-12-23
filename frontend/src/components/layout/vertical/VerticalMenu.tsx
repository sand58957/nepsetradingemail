'use client'

// React Imports
import type { UIEventHandler } from 'react'

// Next Imports
import { useParams, usePathname } from 'next/navigation'

// MUI Imports
import { useTheme } from '@mui/material/styles'

// Type Imports
import type { VerticalMenuContextProps } from '@menu/components/vertical-menu/Menu'

// Component Imports
import { Menu, SubMenu, MenuItem, MenuSection } from '@menu/vertical-menu'

// Config Imports
import { channels } from '@configs/channels'

// Hook Imports
import useVerticalNav from '@menu/hooks/useVerticalNav'

// Styled Component Imports
import StyledVerticalNavExpandIcon from '@menu/styles/vertical/StyledVerticalNavExpandIcon'

// Style Imports
import menuItemStyles from '@core/styles/vertical/menuItemStyles'
import menuSectionStyles from '@core/styles/vertical/menuSectionStyles'
import styles from './VerticalMenu.module.css'

type RenderExpandIconProps = {
  open?: boolean
  transitionDuration?: VerticalMenuContextProps['transitionDuration']
}

type Props = {
  onScroll: UIEventHandler<HTMLDivElement>
  role: string
}

const RenderExpandIcon = ({ open, transitionDuration }: RenderExpandIconProps) => (
  <StyledVerticalNavExpandIcon open={open} transitionDuration={transitionDuration}>
    <i className='tabler-chevron-right' />
  </StyledVerticalNavExpandIcon>
)

const adminPages = [
  ...['', '/posts', '/categories', '/tags', '/authors', '/analytics', '/settings'].map(page => `/blog${page}`),
  ...['/users', '/credits', '/settings'].map(page => `/admin${page}`)
]

const findCurrentPage = (path: string, isAdmin: boolean) => {
  const pages = [
    ...channels.flatMap(channel => channel.pages.map(({ href, covers = href }) => ({ href, covers }))),
    ...['/dashboards', '/pages/user-profile', '/api-keys', ...(isAdmin ? adminPages : [])].map(href => ({
      href,
      covers: href
    }))
  ]

  return pages
    .filter(({ covers }) => path === covers || path.startsWith(`${covers}/`))
    .sort((a, b) => b.covers.length - a.covers.length)[0]?.href
}

const VerticalMenu = ({ onScroll, role }: Props) => {
  // Hooks
  const theme = useTheme()
  const verticalNavOptions = useVerticalNav()
  const { lang: locale } = useParams()
  const pathname = usePathname()

  // Vars
  const { transitionDuration } = verticalNavOptions
  const isSuperAdmin = role === 'superadmin'
  const isAdmin = role === 'admin' || role === 'superadmin'

  // Highlights the page itself, or the closest one above it: creating an SMS campaign belongs to SMS › Campaigns
  const current = findCurrentPage(pathname.replace(/^\/[a-z]{2}(?=\/)/, ''), isAdmin)

  const linkTo = (href: string) => {
    const url = `/${locale}${href}`

    return href === current ? { href: url, exactMatch: false as const, activeUrl: pathname } : { href: url }
  }

  return (
    <div className={styles.scroller} onScroll={onScroll}>
      <Menu
        aria-label='Main'
        popoutMenuOffset={{ mainAxis: 23 }}
        menuItemStyles={menuItemStyles(verticalNavOptions, theme)}
        renderExpandIcon={({ open }) => <RenderExpandIcon open={open} transitionDuration={transitionDuration} />}
        menuSectionStyles={menuSectionStyles(verticalNavOptions, theme)}
      >
        <MenuItem {...linkTo('/dashboards')} icon={<i className='tabler-home' />}>
          Home
        </MenuItem>

        {/* One row per channel. Only the open channel lists its pages, so the menu stays short. */}
        <MenuSection label='Channels'>
          {channels.map(channel => (
            <SubMenu key={channel.id} label={channel.name} icon={<i className={channel.icon} />}>
              {channel.pages
                .filter(page => !page.adminOnly || isAdmin)
                .map(page => (
                  <MenuItem key={page.href} {...linkTo(page.href)} icon={<i className={page.icon} />}>
                    {page.label}
                  </MenuItem>
                ))}
            </SubMenu>
          ))}
        </MenuSection>

        <MenuSection label='Account'>
          <MenuItem {...linkTo('/pages/user-profile')} icon={<i className='tabler-user' />}>
            Profile
          </MenuItem>
          <MenuItem {...linkTo('/api-keys')} icon={<i className='tabler-key' />}>
            API keys
          </MenuItem>
        </MenuSection>

        {isAdmin && (
          <MenuSection label='Admin'>
            <SubMenu label='Blog' icon={<i className='tabler-article' />}>
              <MenuItem {...linkTo('/blog')} icon={<i className='tabler-layout-dashboard' />}>
                Overview
              </MenuItem>
              <MenuItem {...linkTo('/blog/posts')} icon={<i className='tabler-file-text' />}>
                Posts
              </MenuItem>
              <MenuItem {...linkTo('/blog/categories')} icon={<i className='tabler-folders' />}>
                Categories
              </MenuItem>
              <MenuItem {...linkTo('/blog/tags')} icon={<i className='tabler-tags' />}>
                Tags
              </MenuItem>
              <MenuItem {...linkTo('/blog/authors')} icon={<i className='tabler-user-edit' />}>
                Authors
              </MenuItem>
              <MenuItem {...linkTo('/blog/analytics')} icon={<i className='tabler-chart-bar' />}>
                Analytics
              </MenuItem>
              <MenuItem {...linkTo('/blog/settings')} icon={<i className='tabler-settings' />}>
                Settings
              </MenuItem>
            </SubMenu>
            {isSuperAdmin && (
              <SubMenu label='System' icon={<i className='tabler-server-cog' />}>
                <MenuItem {...linkTo('/admin/users')} icon={<i className='tabler-users' />}>
                  Users
                </MenuItem>
                <MenuItem {...linkTo('/admin/credits')} icon={<i className='tabler-coin' />}>
                  API credits
                </MenuItem>
                <MenuItem {...linkTo('/admin/settings')} icon={<i className='tabler-settings' />}>
                  System settings
                </MenuItem>
                <MenuItem
                  href='https://errors.nepalfillings.com'
                  target='_blank'
                  rel='noopener noreferrer'
                  icon={<i className='tabler-bug' />}
                  suffix={<i className='tabler-external-link text-base' />}
                >
                  Error monitoring
                </MenuItem>
              </SubMenu>
            )}
          </MenuSection>
        )}
      </Menu>
    </div>
  )
}

export default VerticalMenu
