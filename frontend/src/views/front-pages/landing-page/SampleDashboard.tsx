// React Imports
import { useMemo, useState } from 'react'

// Component Imports
import HomeScreen from '@views/home/HomeScreen'

// Type Imports
import type { ActivityRange } from '@/services/dashboard'

// Data Imports
import { sampleActivity } from '@/data/landingDashboard'

type Props = {
  linkTo: (page: string) => string
}

/** The dashboard's own Home screen, with a made-up shop's numbers in it */
const SampleDashboard = ({ linkTo }: Props) => {
  // States
  const [range, setRange] = useState<ActivityRange>('30d')

  // Vars
  const activity = useMemo(() => sampleActivity(range), [range])

  return <HomeScreen embedded data={activity} loading={false} range={range} onRange={setRange} linkTo={linkTo} />
}

export default SampleDashboard
