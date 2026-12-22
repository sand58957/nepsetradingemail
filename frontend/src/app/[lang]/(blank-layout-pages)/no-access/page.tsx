// Next Imports
import type { Metadata } from 'next'

// Component Imports
import NotAuthorized from '@views/NotAuthorized'

export const metadata: Metadata = {
  title: 'No access',
  robots: { index: false }
}

const NoAccessPage = () => <NotAuthorized />

export default NoAccessPage
