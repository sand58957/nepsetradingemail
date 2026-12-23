'use client'

// React Imports
import { useState } from 'react'
import type { ReactNode } from 'react'

// Next Imports
import Link from 'next/link'
import { useParams } from 'next/navigation'

// MUI Imports
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'

// Component Imports
import ActivityPanel from './ActivityPanel'
import LoadError from './LoadError'
import PageBand from './PageBand'
import PageHeader from './PageHeader'
import RecentCampaigns from './RecentCampaigns'
import SetupGuide from './SetupGuide'
import StatStrip from './StatStrip'
import { campaignRow } from './channelStats'
import { descriptions, setupGuides } from './channelScreens'

// Type Imports
import type { Stat } from './StatStrip'
import type { ChannelStats, ContactChannelId } from './channelScreens'

// Config Imports
import { getChannel } from '@configs/channels'

// Hook Imports
import useLoad from '@/hooks/useLoad'

// Util Imports
import { formatCount, formatPercent } from './format'

type Props = {
  channel: ContactChannelId
  load: () => Promise<{ data: ChannelStats }>

  /** SMS only: asks the provider for the current credit balance */
  loadCredits?: () => Promise<{ data: { credit_balance: number } }>
}

const ChannelOverview = ({ channel: id, load, loadCredits }: Props) => {
  // States
  const [refreshing, setRefreshing] = useState(false)
  const [refreshFailed, setRefreshFailed] = useState(false)

  // Hooks
  const { lang: locale } = useParams()
  const { data: stats, setData, loading, failed, reload } = useLoad(async () => (await load()).data)

  // Vars
  const channel = getChannel(id)
  const base = `/${locale}${channel.home}`
  const guide = setupGuides[id]
  const { contacts, messages } = stats ?? {}
  const campaigns = stats?.recent_campaigns ?? []

  const refreshCredits = async () => {
    if (!loadCredits) return

    setRefreshing(true)
    setRefreshFailed(false)

    try {
      const { data } = await loadCredits()

      setData(current => current && { ...current, credit_balance: data.credit_balance })
    } catch {
      setRefreshFailed(true)
    } finally {
      setRefreshing(false)
    }
  }

  const contactsStat: Stat = {
    label: 'Contacts',
    value: formatCount(contacts?.total_contacts),
    hint: `${formatCount(contacts?.opted_in)} opted in`
  }

  const sentStat: Stat = {
    label: 'Sent in total',
    value: formatCount(messages?.total_sent),
    hint: `${formatCount(contacts?.total_campaigns)} campaigns`
  }

  const deliveredStat: Stat = {
    label: 'Delivered',
    value: formatPercent(messages?.total_delivered, messages?.total_sent),
    hint: `${formatCount(messages?.total_delivered)} messages`
  }

  const firstStat: Partial<Record<ContactChannelId, Stat>> = {
    sms: {
      label: 'Credits left',
      value: formatCount(stats?.credit_balance),
      hint: refreshFailed ? 'Couldn’t refresh. Try again.' : `${formatCount(messages?.total_credits)} used so far`,
      action: (
        <IconButton size='small' aria-label='Refresh credits' onClick={refreshCredits} disabled={refreshing || loading}>
          <i className={refreshing ? 'tabler-refresh text-lg animate-spin' : 'tabler-refresh text-lg'} />
        </IconButton>
      )
    },
    'phone-sms': {
      label: 'Sent today',
      value: formatCount(stats?.sent_today),
      hint: `of ${formatCount(stats?.daily_limit)} allowed per day`
    }
  }

  const lastStat: Partial<Record<ContactChannelId, Stat>> = {
    whatsapp: {
      label: 'Read',
      value: formatPercent(messages?.total_read, messages?.total_sent),
      hint: `${formatCount(messages?.total_read)} messages`
    }
  }

  const extraActions: ReactNode = id !== 'messenger' && (
    <Button component={Link} href={`${base}/contacts/import`} variant='outlined' color='secondary'>
      Import contacts
    </Button>
  )

  return (
    <div className='flex flex-col gap-6'>
      <PageBand>
        <PageHeader
          channel={id}
          title={channel.name}
          description={descriptions[id]}
          actions={
            <>
              {extraActions}
              <Button component={Link} href={`/${locale}${channel.createHref}`} variant='contained'>
                New campaign
              </Button>
            </>
          }
        />
        <StatStrip
          loading={loading}
          stats={[firstStat[id], contactsStat, sentStat, deliveredStat, lastStat[id]].filter(stat => !!stat)}
        />
      </PageBand>

      {failed && <LoadError onRetry={reload} />}

      {/* Someone who has sent a campaign is set up */}
      {stats && guide && !messages?.total_sent && (
        <SetupGuide title={`Set up ${channel.name}`} storagePrefix={guide.storagePrefix} steps={guide.steps(stats)} />
      )}

      {/* Before the first campaign the setup guide stands here instead */}
      {(loading || Boolean(messages?.total_sent)) && <ActivityPanel channel={id} />}

      <RecentCampaigns
        loading={loading}
        rows={campaigns.slice(0, 5).map(campaign => campaignRow(campaign, base, [campaign.failed_count]))}
        reachedLabel='Delivered'
        countLabels={['Failed']}
        allHref={`${base}/campaigns`}
        createHref={`/${locale}${channel.createHref}`}
      />
    </div>
  )
}

export default ChannelOverview
