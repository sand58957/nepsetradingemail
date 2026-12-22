// Type Imports
import type { CampaignRow } from './RecentCampaigns'
import type { Meter } from './MeterList'

export type EmailCampaign = {
  id: number
  name: string
  subject?: string
  status: string
  created_at: string
  sent: number
  to_send?: number
  views: number
  clicks: number
}

export type EmailList = {
  id: number
  name: string
  type: string
  optin: string
  subscriber_count: number
}

export const emailCampaignRow = (campaign: EmailCampaign, localePath: string): CampaignRow => ({
  id: campaign.id,
  name: campaign.name,
  status: campaign.status,
  date: campaign.created_at,
  href: `${localePath}/campaigns/${campaign.id}`,
  sent: campaign.sent || 0,
  target: campaign.to_send,
  reached: campaign.views || 0,
  counts: [campaign.clicks || 0]
})

/** Placeholder rows while loading, then the biggest lists first */
export const listMeters = (lists: EmailList[], loading: boolean, limit = 6): Meter[] => {
  if (loading) return [1, 2, 3, 4].map(() => ({ label: '\u00a0', value: 0, of: 1 }))

  const largest = Math.max(0, ...lists.map(list => list.subscriber_count || 0))

  return [...lists]
    .sort((a, b) => (b.subscriber_count || 0) - (a.subscriber_count || 0))
    .slice(0, limit)
    .map(list => ({ label: list.name, value: list.subscriber_count || 0, of: largest }))
}
