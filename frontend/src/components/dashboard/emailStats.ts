// Type Imports
import type { CampaignRow } from './RecentCampaigns'
import type { Meter } from './MeterList'
import type { Stat } from './StatStrip'

// Util Imports
import { formatCount, formatPercent } from './format'

export type EmailCampaign = {
  id: number
  name: string
  subject?: string
  status: string
  created_at: string
  sent: number
  to_send?: number
  views?: number
  clicks?: number
  failed?: number
}

/** What a customer's emails did. Nobody counts opens and clicks for them. */
export type OwnEmailTotals = {
  emails_sent: number
  emails_failed: number
  emails_this_month: number

  /** -1 when the plan has no limit */
  monthly_emails: number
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

export const ownEmailCampaignRow = (campaign: EmailCampaign, localePath: string): CampaignRow => ({
  ...emailCampaignRow(campaign, localePath),
  reached: null,
  counts: [campaign.failed || 0]
})

export const ownEmailTotals = (totals?: OwnEmailTotals | null): Stat[] => [
  { label: 'Emails sent', value: formatCount(totals?.emails_sent), hint: 'Campaigns and automations' },
  {
    label: 'Not delivered',
    value: formatCount(totals?.emails_failed),
    hint: `${formatPercent(totals?.emails_failed, (totals?.emails_sent ?? 0) + (totals?.emails_failed ?? 0))} of all emails`
  },
  {
    label: 'This month',
    value: formatCount(totals?.emails_this_month),
    hint:
      (totals?.monthly_emails ?? 0) < 0
        ? 'No limit in your plan'
        : `of ${formatCount(totals?.monthly_emails)} in your plan`
  }
]

/** Placeholder rows while loading, then the biggest lists first */
export const listMeters = (lists: EmailList[], loading: boolean, limit = 6): Meter[] => {
  if (loading) return [1, 2, 3, 4].map(() => ({ label: '\u00a0', value: 0, of: 1 }))

  const largest = Math.max(0, ...lists.map(list => list.subscriber_count || 0))

  return [...lists]
    .sort((a, b) => (b.subscriber_count || 0) - (a.subscriber_count || 0))
    .slice(0, limit)
    .map(list => ({ label: list.name, value: list.subscriber_count || 0, of: largest }))
}
