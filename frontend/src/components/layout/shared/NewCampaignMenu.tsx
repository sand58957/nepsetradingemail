'use client'

// React Imports
import { useState } from 'react'
import type { MouseEvent } from 'react'

// Next Imports
import Link from 'next/link'
import { useParams } from 'next/navigation'

// MUI Imports
import Button from '@mui/material/Button'
import ListItemText from '@mui/material/ListItemText'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'

// Component Imports
import ChannelBadge from '@components/dashboard/ChannelBadge'

// Config Imports
import { channels } from '@configs/channels'

const NewCampaignMenu = () => {
  // States
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)

  // Hooks
  const { lang: locale } = useParams()

  return (
    <>
      <Button
        id='new-campaign-button'
        variant='tonal'
        aria-label='New campaign'
        aria-haspopup='menu'
        aria-expanded={Boolean(anchorEl)}
        aria-controls={anchorEl ? 'new-campaign-menu' : undefined}
        onClick={(event: MouseEvent<HTMLElement>) => setAnchorEl(event.currentTarget)}
        className='max-sm:min-is-0 max-sm:pli-3'
      >
        <i className='tabler-plus text-xl' />
        <span className='max-sm:hidden mis-1.5'>New campaign</span>
      </Button>
      <Menu
        id='new-campaign-menu'
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ list: { 'aria-labelledby': 'new-campaign-button' }, paper: { sx: { mt: 2, minInlineSize: 272 } } }}
      >
        {channels.map(channel => (
          <MenuItem
            key={channel.id}
            component={Link}
            href={`/${locale}${channel.createHref}`}
            onClick={() => setAnchorEl(null)}
            className='gap-3'
          >
            <ChannelBadge channel={channel.id} />
            <ListItemText
              primary={channel.name}
              secondary={channel.createHint}
              slotProps={{ primary: { className: 'font-medium' }, secondary: { variant: 'body2' } }}
            />
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}

export default NewCampaignMenu
