'use client'

// React Imports
import { useState } from 'react'

// Next Imports
import { useParams } from 'next/navigation'

// Component Imports
import HomeScreen from './HomeScreen'

// Type Imports
import type { ActivityRange } from '@/services/dashboard'

// Service Imports
import dashboardService from '@/services/dashboard'

// Hook Imports
import useLoad from '@/hooks/useLoad'

const HomeDashboard = () => {
  // States
  const [range, setRange] = useState<ActivityRange>('30d')

  // Hooks
  const { lang: locale } = useParams()
  const { data, loading, failed, reload } = useLoad(() => dashboardService.getActivity(range), range)

  return (
    <HomeScreen
      data={data}
      loading={loading}
      failed={failed}
      onRetry={reload}
      range={range}
      onRange={setRange}
      linkTo={page => `/${locale}${page}`}
    />
  )
}

export default HomeDashboard
