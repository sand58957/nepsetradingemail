'use client'

// Next Imports
import dynamic from 'next/dynamic'

// Type Imports
import type { Direction } from '@core/types'

// Loaded after the page is up. A toast raised before then waits in react-toastify's own queue.
const AppReactToastify = dynamic(() => import('@/libs/styles/AppReactToastify'), { ssr: false })

const Toasts = ({ direction }: { direction: Direction }) => <AppReactToastify direction={direction} hideProgressBar />

export default Toasts
