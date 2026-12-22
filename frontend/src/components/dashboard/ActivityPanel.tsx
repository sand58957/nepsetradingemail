'use client'

// React Imports
import { useState } from 'react'

// MUI Imports
import Card from '@mui/material/Card'

// Component Imports
import ActivityChart from './ActivityChart'
import ActivityFigures from './ActivityFigures'
import ActivitySkeleton from './ActivitySkeleton'
import LoadError from './LoadError'
import RangeControl from './RangeControl'

// Type Imports
import type { ActivityRange } from '@/services/dashboard'
import type { ChannelId } from '@configs/channels'

// Service Imports
import dashboardService from '@/services/dashboard'

// Hook Imports
import useLoad from '@/hooks/useLoad'

// Util Imports
import { getRange } from './activity'

// Style Imports
import styles from './Activity.module.css'

type Props = {
  channel: ChannelId
  startWith?: ActivityRange
}

/** What one channel sent over time, for that channel's own pages */
const ActivityPanel = ({ channel, startWith = '30d' }: Props) => {
  // States
  const [range, setRange] = useState(startWith)

  // Hooks
  const { data, loading, failed, reload } = useLoad(() => dashboardService.getActivity(range, channel), range)

  // Vars
  const title = channel === 'email' ? 'Emails over time' : 'Messages over time'
  const label = channel === 'email' ? 'Emails sent' : 'Messages sent'

  return (
    <Card component='section' className={styles.panel} aria-busy={loading}>
      <div className={styles.panelTop}>
        <h2>{title}</h2>
        <RangeControl value={range} onChange={setRange} />
      </div>
      {failed && <LoadError onRetry={reload} message='We couldn’t load the chart.' />}
      {data ? (
        <>
          <ActivityFigures activity={data} label={label} />
          <ActivityChart activity={data} busy={loading} emptyText={`Nothing sent ${getRange(data.range).within}`} />
        </>
      ) : (
        !failed && <ActivitySkeleton label={label} />
      )}
    </Card>
  )
}

export default ActivityPanel
