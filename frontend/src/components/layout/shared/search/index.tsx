'use client'

// React Imports
import { useEffect, useState } from 'react'

// Next Imports
import dynamic from 'next/dynamic'

// MUI Imports
import ButtonBase from '@mui/material/ButtonBase'
import IconButton from '@mui/material/IconButton'

// The search window is downloaded after the page has settled, so it doesn't slow the page
// down but is ready to type in as soon as someone opens it
const loadDialog = () => import('./SearchDialog')
const SearchDialog = dynamic(loadDialog, { ssr: false })

const NavSearch = () => {
  // States
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const openSearch = () => {
    setLoaded(true)
    setOpen(true)
  }

  useEffect(() => {
    const timer = setTimeout(loadDialog, 2000)

    return () => clearTimeout(timer)
  }, [])

  // Open or close with ⌘K / Ctrl+K
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setLoaded(true)
        setOpen(current => !current)
      }
    }

    document.addEventListener('keydown', onKeyDown)

    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <>
      <IconButton
        aria-label='Search pages'
        className='text-textPrimary'
        sx={{ '@media (min-width: 1201px)': { display: 'none' } }}
        onClick={openSearch}
      >
        <i className='tabler-search' />
      </IconButton>
      <ButtonBase
        onClick={openSearch}
        aria-label='Search pages'
        sx={{
          display: 'none',
          '@media (min-width: 1201px)': { display: 'inline-flex' },
          gap: 2,
          blockSize: 38,
          inlineSize: 220,
          paddingInline: 3,
          justifyContent: 'flex-start',
          borderRadius: 1,
          border: '1px solid var(--mui-palette-divider)',
          color: 'text.secondary',
          fontSize: '0.875rem',
          fontFamily: 'inherit',
          '&:hover': { borderColor: 'var(--mui-palette-customColors-inputBorder)' }
        }}
      >
        <i className='tabler-search text-lg' />
        <span className='grow text-start'>Search pages</span>
        <kbd className='text-xs text-textDisabled'>⌘K</kbd>
      </ButtonBase>
      {loaded && <SearchDialog open={open} setOpen={setOpen} />}
    </>
  )
}

export default NavSearch
