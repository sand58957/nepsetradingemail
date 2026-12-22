// Style Imports
import 'react-perfect-scrollbar/dist/css/styles.css'

// Type Imports
import type { ChildrenType } from '@core/types'

// Component Imports
import ReduxProvider from '@/redux-store/ReduxProvider'

// The store holds sample data for these demo apps only, so it stays out of every other page
const AppsLayout = ({ children }: ChildrenType) => <ReduxProvider>{children}</ReduxProvider>

export default AppsLayout
