// Third-party Imports
import classnames from 'classnames'

// Component Imports
import NavToggle from './NavToggle'
import NavSearch from '@components/layout/shared/search'
import AccountSwitcher from '@components/layout/shared/AccountSwitcher'
import ModeDropdown from '@components/layout/shared/ModeDropdown'
import NewCampaignMenu from '@components/layout/shared/NewCampaignMenu'
import UserDropdown from '@components/layout/shared/UserDropdown'

// Util Imports
import { verticalLayoutClasses } from '@layouts/utils/layoutClasses'

const NavbarContent = () => {
  return (
    <div
      className={classnames(
        verticalLayoutClasses.navbarContent,
        'flex items-center justify-between gap-2 sm:gap-4 is-full'
      )}
    >
      <div className='flex items-center gap-1 sm:gap-3 min-is-0'>
        <NavToggle />
        <AccountSwitcher />
      </div>
      <div className='flex items-center gap-1 sm:gap-2'>
        <NavSearch />
        {/* No room for it on a folded phone */}
        <div className='max-[299px]:hidden'>
          <ModeDropdown />
        </div>
        <NewCampaignMenu />
        <UserDropdown />
      </div>
    </div>
  )
}

export default NavbarContent
