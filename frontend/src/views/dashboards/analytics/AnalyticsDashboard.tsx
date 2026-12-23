'use client'

// Next Imports
import { useParams } from 'next/navigation'

// MUI Imports
import Grid from '@mui/material/Grid'

// Third-party Imports
import { useSession } from 'next-auth/react'

// Component Imports
import ActivityPanel from '@components/dashboard/ActivityPanel'
import EmptyState from '@components/dashboard/EmptyState'
import LoadError from '@components/dashboard/LoadError'
import MeterList from '@components/dashboard/MeterList'
import PageHeader from '@components/dashboard/PageHeader'
import Panel from '@components/dashboard/Panel'
import RecentCampaigns from '@components/dashboard/RecentCampaigns'
import StatStrip from '@components/dashboard/StatStrip'
import { emailCampaignRow, listMeters, ownEmailCampaignRow, ownEmailTotals } from '@components/dashboard/emailStats'

// Service Imports
import analyticsService from '@/services/analytics'
import dashboardService from '@/services/dashboard'
import { importService } from '@/services/import'

// Type Imports
import type { AnalyticsOverview } from '@/services/analytics'
import type { ImportAnalytics } from '@/types/email'
import type { EmailCampaign, EmailList, OwnEmailTotals } from '@components/dashboard/emailStats'

// Hook Imports
import useLoad from '@/hooks/useLoad'

// Util Imports
import { isAdmin } from '@/utils/roles'
import { formatCount } from '@components/dashboard/format'

type AnalyticsData = {
  overview: AnalyticsOverview | null
  campaigns: EmailCampaign[]
  lists: EmailList[]
  totalLists: number
  imports: ImportAnalytics | null
  totals: OwnEmailTotals | null
}

const valueOf = <T,>(result: PromiseSettledResult<{ data: T }>) =>
  result.status === 'fulfilled' ? (result.value?.data ?? null) : null

// The three sources load side by side. One of them failing must not empty the whole page.
const loadAnalytics = async (): Promise<AnalyticsData | null> => {
  const results = await Promise.allSettled([
    analyticsService.getOverview(),
    dashboardService.getStats(),
    importService.getAnalytics()
  ] as const)

  const firstFailure = results.find(result => result.status === 'rejected')

  if (firstFailure && results.every(result => result.status === 'rejected')) throw firstFailure.reason

  const overview = valueOf(results[0])

  const dashboard = valueOf(results[1]) as
    | (OwnEmailTotals & {
        recent_campaigns?: EmailCampaign[] | null
        list_stats?: EmailList[] | null
        total_lists?: number
      })
    | null

  return {
    overview,
    campaigns: dashboard?.recent_campaigns ?? [],
    lists: overview?.lists?.details ?? dashboard?.list_stats ?? [],
    totalLists: overview?.lists?.total || dashboard?.total_lists || 0,
    totals: dashboard,
    imports: valueOf(results[2]) as ImportAnalytics | null
  }
}

const rate = (value?: number) => `${(value ?? 0).toFixed(1)}%`

const AnalyticsDashboard = () => {
  // Hooks
  const { lang: locale } = useParams()
  const { data: session, status } = useSession()
  const { data, loading, failed, reload } = useLoad(loadAnalytics)

  // Vars
  const { performance, subscribers, campaigns: campaignTotals } = data?.overview ?? {}
  const campaigns = data?.campaigns ?? []
  const lists = data?.lists ?? []
  const imports = data?.imports

  // Admins see the shared campaigns, which count opens and clicks. Customers see their own.
  const shared = isAdmin(session?.role ?? '')
  const hasActivity = Boolean(shared ? performance?.total_sent : data?.totals?.emails_sent)

  const sharedStats = [
    { label: 'Emails sent', value: formatCount(performance?.total_sent), hint: 'By finished campaigns' },
    {
      label: 'Delivered',
      value: rate(performance?.delivery_rate),
      hint: `${formatCount(performance?.total_delivered)} emails`
    },
    {
      label: 'Opened',
      value: rate(performance?.avg_open_rate),
      hint: `${formatCount(performance?.total_opens)} opens`
    },
    {
      label: 'Clicked',
      value: rate(performance?.avg_click_rate),
      hint: `${formatCount(performance?.total_clicks)} clicks`
    },
    {
      label: 'Bounced',
      value: rate(performance?.bounce_rate),
      hint: `${formatCount(performance?.total_bounces)} emails`
    },
    {
      label: 'Marked as spam',
      value: rate(performance?.spam_rate),
      hint: `${formatCount(performance?.spam_reports)} reports`
    }
  ]

  const campaignCounts = [
    { label: 'Sent', value: campaignTotals?.sent ?? 0 },
    { label: 'Sending now', value: campaignTotals?.running ?? 0 },
    { label: 'Draft', value: campaignTotals?.draft ?? 0 }
  ]

  return (
    <div className='flex flex-col gap-6'>
      <PageHeader channel='email' title='Email analytics' description='Everything sent from this account' />

      {failed && <LoadError onRetry={reload} />}

      <StatStrip
        loading={loading || status === 'loading'}
        stats={shared ? sharedStats : ownEmailTotals(data?.totals)}
      />

      {hasActivity && <ActivityPanel channel='email' startWith='12m' />}

      <RecentCampaigns
        loading={loading}
        rows={campaigns.map(campaign => (shared ? emailCampaignRow : ownEmailCampaignRow)(campaign, `/${locale}`))}
        reachedLabel={shared ? 'Opened' : undefined}
        countLabels={[shared ? 'Clicks' : 'Not delivered']}
        allHref={`/${locale}/campaigns/list`}
        createHref={`/${locale}/campaigns/create`}
      />

      <Grid container spacing={6}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Panel title='Subscribers' link={{ label: 'All subscribers', href: `/${locale}/subscribers/list` }}>
            <MeterList
              loading={loading}
              meters={[
                { label: 'Active', value: subscribers?.active ?? 0, of: subscribers?.total ?? 0, tone: 'good' },
                {
                  label: 'Unsubscribed',
                  value: subscribers?.unsubscribed ?? 0,
                  of: subscribers?.total ?? 0,
                  tone: 'quiet'
                },
                {
                  label: 'Blocklisted',
                  value: subscribers?.blocklisted ?? 0,
                  of: subscribers?.total ?? 0,
                  tone: 'bad'
                },
                { label: 'Total', value: subscribers?.total ?? 0 }
              ]}
            />
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Panel
            title='Subscribers by list'
            link={{ label: `All lists${data ? ` (${formatCount(data.totalLists)})` : ''}`, href: `/${locale}/lists` }}
          >
            {!loading && lists.length === 0 ? (
              <EmptyState icon='tabler-list' title='No lists yet'>
                Lists group your subscribers, so you can email some of them and not others.
              </EmptyState>
            ) : (
              <MeterList loading={loading} showShare={false} meters={listMeters(lists, loading, 8)} />
            )}
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Panel title='Campaigns' link={{ label: 'All campaigns', href: `/${locale}/campaigns/list` }}>
            <MeterList
              loading={loading}
              meters={[
                ...campaignCounts.map(count => ({ ...count, of: campaignTotals?.total ?? 0 })),
                { label: 'Total', value: campaignTotals?.total ?? 0 }
              ]}
            />
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Panel title='Imports' link={{ label: 'Import subscribers', href: `/${locale}/subscribers/import` }}>
            <MeterList
              loading={loading}
              meters={[
                { label: 'Files imported', value: imports?.total_imports ?? 0 },
                { label: 'People added', value: imports?.total_successful ?? 0 },
                { label: 'Skipped', value: imports?.total_skipped ?? 0 },
                { label: 'Failed', value: imports?.total_failed ?? 0 },
                { label: 'Active webhooks', value: imports?.active_webhooks ?? 0 }
              ]}
            />
          </Panel>
        </Grid>
      </Grid>
    </div>
  )
}

export default AnalyticsDashboard
