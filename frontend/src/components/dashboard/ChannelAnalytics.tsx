'use client'

// Next Imports
import { useParams } from 'next/navigation'

// MUI Imports
import Grid from '@mui/material/Grid'

// Component Imports
import ActivityPanel from './ActivityPanel'
import EmptyState from './EmptyState'
import LoadError from './LoadError'
import MeterList from './MeterList'
import PageHeader from './PageHeader'
import Panel from './Panel'
import RecentCampaigns from './RecentCampaigns'
import StatStrip from './StatStrip'
import { campaignRow, deliveryMeters } from './channelStats'

// Type Imports
import type { Stat } from './StatStrip'
import type { ChannelCampaign, ChannelStats, ContactChannelId } from './channelScreens'

// Config Imports
import { getChannel } from '@configs/channels'

// Hook Imports
import useLoad from '@/hooks/useLoad'

// Util Imports
import { formatCount, formatPercent } from './format'

type Props = {
  channel: ContactChannelId
  load: () => Promise<{ data: ChannelStats }>
}

// The last column or two of the results table
const resultColumns: Record<ContactChannelId, { label: string; value: (campaign: ChannelCampaign) => number }[]> = {
  sms: [
    { label: 'Failed', value: campaign => campaign.failed_count },
    { label: 'Credits', value: campaign => campaign.credits_used ?? 0 }
  ],
  whatsapp: [
    { label: 'Read', value: campaign => campaign.read_count ?? 0 },
    { label: 'Failed', value: campaign => campaign.failed_count }
  ],
  telegram: [{ label: 'Failed', value: campaign => campaign.failed_count }],
  messenger: [{ label: 'Failed', value: campaign => campaign.failed_count }],
  'phone-sms': [
    { label: 'Failed', value: campaign => campaign.failed_count },
    { label: 'Recipients', value: campaign => campaign.total_targets ?? 0 }
  ]
}

const ChannelAnalytics = ({ channel: id, load }: Props) => {
  // Hooks
  const { lang: locale } = useParams()
  const { data: stats, loading, failed, reload } = useLoad(async () => (await load()).data)

  // Vars
  const channel = getChannel(id)
  const base = `/${locale}${channel.home}`
  const columns = resultColumns[id]
  const { contacts, messages } = stats ?? {}
  const campaigns = stats?.recent_campaigns ?? []
  const sentCampaigns = campaigns.filter(campaign => campaign.sent_count > 0).slice(0, 8)
  const largest = Math.max(0, ...sentCampaigns.map(campaign => campaign.sent_count))

  const fourthStat: Record<ContactChannelId, Stat> = {
    sms: {
      label: 'Credits used',
      value: formatCount(messages?.total_credits),
      hint: `${formatCount(stats?.credit_balance)} left`
    },
    whatsapp: {
      label: 'Read',
      value: formatPercent(messages?.total_read, messages?.total_sent),
      hint: `${formatCount(messages?.total_read)} messages`
    },
    telegram: {
      label: 'Contacts',
      value: formatCount(contacts?.total_contacts),
      hint: `${formatCount(contacts?.opted_in)} opted in`
    },
    messenger: {
      label: 'Contacts',
      value: formatCount(contacts?.total_contacts),
      hint: `${formatCount(contacts?.opted_in)} opted in`
    },
    'phone-sms': {
      label: 'Sent today',
      value: `${formatCount(stats?.sent_today)} / ${formatCount(stats?.daily_limit)}`,
      hint: 'Resets at midnight, Nepal time'
    }
  }

  return (
    <div className='flex flex-col gap-6'>
      <PageHeader channel={id} title={`${channel.name} analytics`} description='Everything sent from this account' />

      {failed && <LoadError onRetry={reload} />}

      <StatStrip
        loading={loading}
        stats={[
          {
            label: 'Sent in total',
            value: formatCount(messages?.total_sent),
            hint: `${formatCount(contacts?.total_campaigns)} campaigns`
          },
          {
            label: 'Delivered',
            value: formatPercent(messages?.total_delivered, messages?.total_sent),
            hint: `${formatCount(messages?.total_delivered)} messages`
          },
          {
            label: 'Failed',
            value: formatPercent(messages?.total_failed, (messages?.total_sent ?? 0) + (messages?.total_failed ?? 0)),
            hint: `${formatCount(messages?.total_failed)} messages`
          },
          fourthStat[id]
        ]}
      />

      {(loading || Boolean(messages?.total_sent)) && <ActivityPanel channel={id} startWith='12m' />}

      <Grid container spacing={6}>
        <Grid size={{ xs: 12, md: 5 }}>
          <Panel title='What happened to your messages'>
            <MeterList loading={loading} meters={deliveryMeters(id, stats)} />
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, md: 7 }}>
          <Panel title='Messages sent, by campaign'>
            {!loading && sentCampaigns.length === 0 ? (
              <EmptyState icon='tabler-chart-bar' title='Nothing sent yet'>
                Send a campaign to compare it with the next one here.
              </EmptyState>
            ) : (
              <MeterList
                loading={loading}
                showShare={false}
                meters={
                  loading
                    ? ['1', '2', '3', '4'].map(() => ({ label: '\u00a0', value: 0, of: 1 }))
                    : sentCampaigns.map(campaign => ({
                        label: campaign.name,
                        value: campaign.sent_count,
                        of: largest
                      }))
                }
              />
            )}
          </Panel>
        </Grid>
      </Grid>

      <RecentCampaigns
        title='Campaign results'
        loading={loading}
        rows={campaigns.map(campaign =>
          campaignRow(
            campaign,
            base,
            columns.map(column => column.value(campaign))
          )
        )}
        reachedLabel='Delivered'
        countLabels={columns.map(column => column.label)}
        allHref={`${base}/campaigns`}
        createHref={`/${locale}${channel.createHref}`}
      />
    </div>
  )
}

export default ChannelAnalytics
