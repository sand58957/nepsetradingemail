// MUI Imports
import Button from '@mui/material/Button'

// Third-party Imports
import { getServerSession } from 'next-auth'

// Type Imports
import type { ChildrenType } from '@core/types'
import type { Locale } from '@configs/i18n'

// Layout Imports
import LayoutWrapper from '@layouts/LayoutWrapper'
import VerticalLayout from '@layouts/VerticalLayout'

// Component Imports
import Providers from '@components/Providers'
import BottomBar from '@components/layout/vertical/BottomBar'
import Navigation from '@components/layout/vertical/Navigation'
import Navbar from '@components/layout/vertical/Navbar'
import VerticalFooter from '@components/layout/vertical/Footer'
import ScrollToTop from '@core/components/scroll-to-top'
import AuthGuard from '@/hocs/AuthGuard'

// Config Imports
import { i18n } from '@configs/i18n'

// Util Imports
import { getMode, getSystemMode } from '@core/utils/serverHelpers'
import { authOptions } from '@/libs/auth'

const Layout = async (props: ChildrenType & { params: Promise<{ lang: string }> }) => {
  const params = await props.params

  const { children } = props

  // Type guard to ensure lang is a valid Locale
  const lang: Locale = i18n.locales.includes(params.lang as Locale) ? (params.lang as Locale) : i18n.defaultLocale

  // Get session for role
  const session = await getServerSession(authOptions)
  const role = session?.role || 'subscriber'

  // Vars
  const direction = i18n.langDirection[lang]
  const mode = await getMode()
  const systemMode = await getSystemMode()

  return (
    <Providers direction={direction}>
      {/* Every screen needs the session before it can ask for its data, so fetch it while the scripts load */}
      <link
        rel='preload'
        as='fetch'
        crossOrigin='anonymous'
        href={`${process.env.NEXTAUTH_BASEPATH || '/api/auth'}/session`}
      />
      <AuthGuard locale={lang} allowedRoles={['superadmin', 'admin', 'user', 'subscriber']}>
        <LayoutWrapper
          systemMode={systemMode}
          verticalLayout={
            <VerticalLayout
              navigation={<Navigation mode={mode} role={role} />}
              navbar={<Navbar />}
              footer={
                <>
                  <VerticalFooter />
                  <BottomBar />
                </>
              }
            >
              {children}
            </VerticalLayout>
          }
        />
        <ScrollToTop className='mui-fixed'>
          <Button
            variant='contained'
            aria-label='Back to top'
            className='is-10 bs-10 rounded-full p-0 min-is-0 flex items-center justify-center'
          >
            <i className='tabler-arrow-up' />
          </Button>
        </ScrollToTop>
      </AuthGuard>
    </Providers>
  )
}

export default Layout
