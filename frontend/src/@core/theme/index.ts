// Next Imports
import { Public_Sans } from 'next/font/google'

// MUI Imports
import type { Theme } from '@mui/material/styles'

// Type Imports
import type { Settings } from '@core/contexts/settingsContext'
import type { SystemMode, Skin } from '@core/types'

// Theme Options Imports
import overrides from './overrides'
import colorSchemes from './colorSchemes'
import spacing from './spacing'
import shadows from './shadows'
import customShadows from './customShadows'
import typography from './typography'

// Variable font: one file covers every weight
const public_sans = Public_Sans({ subsets: ['latin'], display: 'swap' })

const theme = (settings: Settings, mode: SystemMode, direction: Theme['direction']): Theme => {
  return {
    direction,
    components: overrides(settings.skin as Skin),
    colorSchemes: colorSchemes(settings.skin as Skin),
    ...spacing,
    shape: {
      borderRadius: 8,
      customBorderRadius: {
        xs: 4,
        sm: 6,
        md: 8,
        lg: 12,
        xl: 16
      }
    },
    shadows: shadows(mode),
    typography: typography(public_sans.style.fontFamily),
    customShadows: customShadows(mode),
    mainColorChannels: {
      light: '11 31 75',
      dark: '226 232 248',
      lightShadow: '11 31 75',
      darkShadow: '2 5 18'
    }
  } as Theme
}

export default theme
