// Type Imports
import type { CampaignRow } from './RecentCampaigns'
import type { Meter } from './MeterList'
import type { ChannelCampaign, ChannelStats, ContactChannelId } from './channelScreens'

export const campaignRow = (campaign: ChannelCampaign, base: string, counts: number[]): CampaignRow => ({
  id: campaign.id,
  name: campaign.name,
  status: campaign.status,
  date: campaign.created_at,
  href: `${base}/campaigns/${campaign.id}`,
  sent: campaign.sent_count,
  target: campaign.total_targets,
  reached: campaign.delivered_count,
  counts
})

export const deliveryMeters = (channel: ContactChannelId, stats: ChannelStats | null): Meter[] => {
  const sent = stats?.messages?.total_sent ?? 0
  const delivered = stats?.messages?.total_delivered ?? 0
  const failed = stats?.messages?.total_failed ?? 0

  // Messages that failed are counted apart, not among the sent ones
  return [
    { label: 'Delivered', value: delivered, of: sent, tone: 'good' },
    ...(channel === 'whatsapp' ? [{ label: 'Read', value: stats?.messages?.total_read ?? 0, of: sent }] : []),
    { label: 'Waiting for a delivery report', value: Math.max(0, sent - delivered), of: sent, tone: 'quiet' },
    { label: 'Failed to send', value: failed, of: sent + failed, tone: 'bad' },
    ...(channel === 'phone-sms' ? [{ label: 'Replies in the last 7 days', value: stats?.replies_7d ?? 0 }] : [])
  ]
}
