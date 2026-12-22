'use client'

// React Imports
import { useLayoutEffect } from 'react'

// Next.js draws the not-found page in the browser, without the theme and without running
// the script that restores dark mode, so it reads the visitor's choice itself.
const SavedMode = ({ storageKey }: { storageKey: string }) => {
  useLayoutEffect(() => {
    try {
      document.documentElement.toggleAttribute('data-dark', localStorage.getItem(storageKey) === 'dark')
    } catch {
      // Storage is blocked: stay light
    }
  }, [storageKey])

  return null
}

export default SavedMode
