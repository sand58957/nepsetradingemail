'use client'

// MUI Imports
import IconButton from '@mui/material/IconButton'

// Hook Imports
import useVerticalNav from '@menu/hooks/useVerticalNav'

// Always rendered and hidden with CSS, so it is there before the scripts have loaded.
// Phones open the menu from the bar at the bottom instead.
const NavToggle = () => {
  const { toggleVerticalNav, isToggled } = useVerticalNav()

  return (
    <IconButton
      aria-label='Open menu'
      aria-expanded={Boolean(isToggled)}
      className='text-textPrimary -mis-2'
      sx={{ display: 'none', '@media (min-width: 600px) and (max-width: 1200px)': { display: 'inline-flex' } }}
      onClick={() => toggleVerticalNav(true)}
    >
      <i className='tabler-menu-2' />
    </IconButton>
  )
}

export default NavToggle
