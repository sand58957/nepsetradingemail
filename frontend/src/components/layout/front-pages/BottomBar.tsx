// Next Imports
import Link from 'next/link'

// Third-party Imports
import classnames from 'classnames'

// Component Imports
import BarMark from '@components/layout/shared/BarMark'

// Data Imports
import { menuItems, useIsCurrent } from './menuItems'
import type { MenuItem } from './menuItems'

// Styles Imports
import bar from '@components/layout/shared/PhoneBar.module.css'

type Props = { isMenuOpen: boolean; onOpenMenu: () => void }

const pick = (...labels: string[]) => menuItems.filter(({ label }) => labels.includes(label))

const before = pick('Home', 'Features', 'Pricing')

// Someone's own dashboard. Whoever isn't signed in signs in first, and then lands there.
const dashboard: MenuItem = { label: 'Dashboard', href: '/dashboards', icon: 'tabler-layout-dashboard', section: null }
const after = [dashboard, ...pick('Contact')]

// The dashboard's phone bar on the public pages, with signing up in the middle
const BottomBar = ({ isMenuOpen, onOpenMenu }: Props) => {
  // Hooks
  const isCurrent = useIsCurrent()

  const link = (item: MenuItem) => (
    <li key={item.label} className={item.label === 'Contact' ? bar.spare : undefined}>
      <Link href={item.href} aria-current={isCurrent(item) ? (item.section ? 'location' : 'page') : undefined}>
        <i className={item.icon} aria-hidden='true' />
        {item.label}
      </Link>
    </li>
  )

  return (
    <nav className={classnames(bar.bar, bar.long)} aria-label='Quick links'>
      <ul>{before.map(link)}</ul>
      <Link href='/register' className={bar.send}>
        <BarMark />
        Start free
      </Link>
      <ul>
        {after.map(link)}
        <li>
          <button type='button' aria-haspopup='dialog' aria-expanded={isMenuOpen} onClick={onOpenMenu}>
            <i className='tabler-menu-2' aria-hidden='true' />
            Menu
          </button>
        </li>
      </ul>
    </nav>
  )
}

export default BottomBar
