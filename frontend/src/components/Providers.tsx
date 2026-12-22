// Type Imports
import type { ChildrenType, Direction, Mode } from '@core/types'

// Context Imports
import { NextAuthProvider } from '@/contexts/nextAuthProvider'
import { VerticalNavProvider } from '@menu/contexts/verticalNavContext'
import { SettingsProvider } from '@core/contexts/settingsContext'
import ThemeProvider from '@components/theme'
import SentryClient from '@components/SentryClient'

// Component Imports
import Toasts from '@components/Toasts'

// Util Imports
import { getMode, getSettingsFromCookie, getSystemMode } from '@core/utils/serverHelpers'

type Props = ChildrenType & {
  direction: Direction

  /** Mode for visitors who haven't chosen one. Falls back to themeConfig.mode. */
  defaultMode?: Mode
}

const Providers = async (props: Props) => {
  // Props
  const { children, direction, defaultMode } = props

  // Vars
  const mode = await getMode(defaultMode)
  const settingsCookie = await getSettingsFromCookie()
  const systemMode = await getSystemMode(defaultMode)

  return (
    <NextAuthProvider basePath={process.env.NEXTAUTH_BASEPATH}>
      <SentryClient />
      <VerticalNavProvider defaultCollapsed={settingsCookie?.layout === 'collapsed'}>
        <SettingsProvider settingsCookie={settingsCookie} mode={mode}>
          <ThemeProvider direction={direction} systemMode={systemMode}>
            {children}
            <Toasts direction={direction} />
          </ThemeProvider>
        </SettingsProvider>
      </VerticalNavProvider>
    </NextAuthProvider>
  )
}

export default Providers
