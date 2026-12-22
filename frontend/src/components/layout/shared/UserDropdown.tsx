'use client'

// React Imports
import { useRef, useState } from 'react'
import type { MouseEvent } from 'react'

// Next Imports
import { useParams, useRouter } from 'next/navigation'

// MUI Imports
import Avatar from '@mui/material/Avatar'
import ButtonBase from '@mui/material/ButtonBase'
import Popper from '@mui/material/Popper'
import Fade from '@mui/material/Fade'
import Paper from '@mui/material/Paper'
import ClickAwayListener from '@mui/material/ClickAwayListener'
import MenuList from '@mui/material/MenuList'
import Typography from '@mui/material/Typography'
import Divider from '@mui/material/Divider'
import MenuItem from '@mui/material/MenuItem'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'

// Third-party Imports
import { signOut, useSession } from 'next-auth/react'

// Type Imports
import type { Locale } from '@configs/i18n'

// Hook Imports
import { useSettings } from '@core/hooks/useSettings'

// Util Imports
import { getLocalizedUrl } from '@/utils/i18n'
import { getRoleLabel, getRoleColor } from '@/utils/roles'

// Sign-in always returns this picture, so it says nothing about the person
const PLACEHOLDER_IMAGE = '/images/avatars/1.png'

const UserAvatar = ({ name, image }: { name: string; image?: string }) => (
  <Avatar alt='' src={image} sx={{ inlineSize: 36, blockSize: 36, fontSize: '0.8125rem', fontWeight: 600 }}>
    {name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(word => word[0].toUpperCase())
      .join('') || <i className='tabler-user text-xl' />}
  </Avatar>
)

const UserDropdown = () => {
  // States
  const [open, setOpen] = useState(false)

  // Refs
  const anchorRef = useRef<HTMLButtonElement>(null)

  // Hooks
  const router = useRouter()
  const { data: session } = useSession()
  const { settings } = useSettings()
  const { lang: locale } = useParams()

  // Vars
  const userName = session?.user?.name || ''
  const userImage = session?.user?.image && session.user.image !== PLACEHOLDER_IMAGE ? session.user.image : undefined

  const handleDropdownOpen = () => {
    !open ? setOpen(true) : setOpen(false)
  }

  const handleDropdownClose = (event?: MouseEvent<HTMLLIElement> | (MouseEvent | TouchEvent), url?: string) => {
    if (url) {
      router.push(getLocalizedUrl(url, locale as Locale))
    }

    if (anchorRef.current && anchorRef.current.contains(event?.target as HTMLElement)) {
      return
    }

    setOpen(false)
  }

  const handleUserLogout = async () => {
    try {
      // Sign out from the app
      await signOut({ callbackUrl: process.env.NEXT_PUBLIC_APP_URL })
    } catch (error) {
      console.error(error)

      // Show above error in a toast like following
      // toastService.error((err as Error).message)
    }
  }

  return (
    <>
      <ButtonBase
        ref={anchorRef}
        aria-label='Your account'
        aria-haspopup='menu'
        aria-expanded={open}
        onClick={handleDropdownOpen}
        className='rounded-full p-0.5 mis-1'
      >
        <UserAvatar name={userName} image={userImage} />
      </ButtonBase>
      <Popper
        open={open}
        transition
        disablePortal
        placement='bottom-end'
        anchorEl={anchorRef.current}
        className='min-is-[240px] !mbs-3 z-[1]'
      >
        {({ TransitionProps, placement }) => (
          <Fade
            {...TransitionProps}
            style={{
              transformOrigin: placement === 'bottom-end' ? 'right top' : 'left top'
            }}
          >
            <Paper className={settings.skin === 'bordered' ? 'border shadow-none' : 'shadow-lg'}>
              <ClickAwayListener onClickAway={e => handleDropdownClose(e as MouseEvent | TouchEvent)}>
                <MenuList>
                  <div className='flex items-center plb-2 pli-6 gap-2' tabIndex={-1}>
                    <UserAvatar name={userName} image={userImage} />
                    <div className='flex items-start flex-col'>
                      <div className='flex items-center gap-2'>
                        <Typography className='font-medium' color='text.primary'>
                          {session?.user?.name || ''}
                        </Typography>
                        <Chip
                          label={getRoleLabel(session?.role || '')}
                          color={getRoleColor(session?.role || '')}
                          size='small'
                          variant='tonal'
                          sx={{ height: 20, fontSize: '0.7rem' }}
                        />
                      </div>
                      <Typography variant='caption'>{session?.user?.email || ''}</Typography>
                    </div>
                  </div>
                  <Divider className='mlb-1' />
                  <MenuItem className='mli-2 gap-3' onClick={e => handleDropdownClose(e, '/pages/user-profile')}>
                    <i className='tabler-user' />
                    <Typography color='text.primary'>My Profile</Typography>
                  </MenuItem>
                  {(session?.role === 'admin' || session?.role === 'superadmin') && (
                    <MenuItem className='mli-2 gap-3' onClick={e => handleDropdownClose(e, '/settings')}>
                      <i className='tabler-settings' />
                      <Typography color='text.primary'>Settings</Typography>
                    </MenuItem>
                  )}
                  <div className='flex items-center plb-2 pli-3'>
                    <Button
                      fullWidth
                      variant='outlined'
                      color='secondary'
                      size='small'
                      endIcon={<i className='tabler-logout' />}
                      onClick={handleUserLogout}
                      sx={{ '& .MuiButton-endIcon': { marginInlineStart: 1.5 } }}
                    >
                      Log out
                    </Button>
                  </div>
                </MenuList>
              </ClickAwayListener>
            </Paper>
          </Fade>
        )}
      </Popper>
    </>
  )
}

export default UserDropdown
