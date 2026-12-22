import api from './api'
import type { DashboardStats } from '@/types/email'
import type { ChannelId } from '@configs/channels'

export type ActivityRange = '7d' | '30d' | '12w' | '12m'

export type ChannelActivity = {
  id: ChannelId
  contacts: number
  campaigns: number
  ever_sent: boolean

  // Within the range
  sent: number

  /** null when the channel has no delivery reports */
  delivered: number | null
  failed: number
  previous_sent: number

  /** Sent, for each of the columns */
  series: number[]

  /** Its numbers couldn't be read: they are missing, not zero */
  unavailable?: boolean
}

export type ActivityCampaign = {
  channel: ChannelId
  id: number
  name: string
  status: string
  date: string
  scheduled_at: string | null
  target: number
  sent: number
  delivered: number | null
  failed: number
}

export type Activity = {
  range: ActivityRange

  /** What one column of the chart stands for */
  unit: 'day' | 'week' | 'month'

  /** The first day of each column, YYYY-MM-DD in Nepal */
  columns: string[]
  channels: ChannelActivity[]
  recent: ActivityCampaign[]

  /** Scheduled campaigns, then drafts */
  waiting: ActivityCampaign[]
}

export const dashboardService = {
  getStats: async (): Promise<{ data: DashboardStats }> => {
    const response = await api.get('/dashboard/stats')

    return response.data
  },

  getActivity: async (range: ActivityRange, channel?: ChannelId): Promise<Activity | null> => {
    const { data } = await api.get('/dashboard/activity', { params: { range, channel } })

    return data?.success ? data.data : null
  }
}

export default dashboardService
