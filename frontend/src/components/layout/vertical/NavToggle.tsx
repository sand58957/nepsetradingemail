'use client'

// MUI Imports
import IconButton from '@mui/material/IconButton'

// Hook Imports
import useVerticalNav from '@menu/hooks/useVerticalNav'

// Always rendered and hidden with CSS, so it is there on a phone before the scripts have loaded
const NavToggle = () => {
  const { toggleVerticalNav, isToggled } = useVerticalNav()

  return (
    <IconButton
      aria-label='Open menu'
      aria-expanded={Boolean(isToggled)}
      className='text-textPrimary -mis-2'
      sx={{ display: 'none', '@media (max-width: 1200px)': { display: 'inline-flex' } }}
      onClick={() => toggleVerticalNav(true)}
    >
      <i className='tabler-menu-2' />
    </IconButton>
  )
}

export default NavToggle
