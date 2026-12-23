'use client'

// Next Imports
import Link from 'next/link'
import { useParams } from 'next/navigation'

// MUI Imports
import Button from '@mui/material/Button'
import Grid from '@mui/material/Grid'

// Third-party Imports
import { useSession } from 'next-auth/react'

// Component Imports
import ActivityPanel from '@components/dashboard/ActivityPanel'
import EmptyState from '@components/dashboard/EmptyState'
import LoadError from '@components/dashboard/LoadError'
import MeterList from '@components/dashboard/MeterList'
import PageBand from '@components/dashboard/PageBand'
import PageHeader from '@components/dashboard/PageHeader'
import Panel from '@components/dashboard/Panel'
import RecentCampaigns from '@components/dashboard/RecentCampaigns'
import SetupGuide from '@components/dashboard/SetupGuide'
import StatStrip from '@components/dashboard/StatStrip'
import { emailCampaignRow, listMeters, ownEmailCampaignRow, ownEmailTotals } from '@components/dashboard/emailStats'

// Type Imports
import type { EmailCampaign, EmailList, OwnEmailTotals } from '@components/dashboard/emailStats'

// Service Imports
import api from '@/services/api'

// Hook Imports
import useLoad from '@/hooks/useLoad'

// Util Imports
import { isAdmin } from '@/utils/roles'
import { formatCount } from '@components/dashboard/format'

// Dashboard data shape from Go backend
interface DashboardData extends OwnEmailTotals {
  total_subscribers: number
  active_subscribers: number
  total_lists: number
  total_campaigns: number
  campaigns_sent: number
  open_rate: number
  click_rate: number
  recent_campaigns: EmailCampaign[] | null
  list_stats: EmailList[] | null
  verified_domains?: number
}

const loadDashboard = async (): Promise<DashboardData | null> => {
  const { data } = await api.get('/dashboard/stats')

  return data?.success ? data.data : null
}

const EmailDashboard = () => {
  // Hooks
  const { lang: locale } = useParams()
  const { data: session, status } = useSession()
  const { data, loading, failed, reload } = useLoad(loadDashboard)

  // Vars
  const campaigns = data?.recent_campaigns ?? []
  const lists = data?.list_stats ?? []

  // Admins see the shared campaigns, which count opens and clicks. Customers see their own.
  const shared = isAdmin(session?.role ?? '')
  const hasActivity = Boolean(shared ? data?.campaigns_sent : data?.emails_sent)

  return (
    <div className='flex flex-col gap-6'>
      <PageBand>
        <PageHeader
          channel='email'
          title='Email'
          description='Newsletters, offers and automatic emails'
          actions={
            <>
              <Button component={Link} href={`/${locale}/subscribers/import`} variant='outlined' color='secondary'>
                Import subscribers
              </Button>
              <Button component={Link} href={`/${locale}/campaigns/create`} variant='contained'>
                New campaign
              </Button>
            </>
          }
        />
        <StatStrip
          loading={loading || status === 'loading'}
          stats={[
            {
              label: 'Subscribers',
              value: formatCount(data?.total_subscribers),
              hint: `${formatCount(data?.active_subscribers)} active`
            },
            ...(shared
              ? [
                  {
                    label: 'Campaigns',
                    value: formatCount(data?.total_campaigns),
                    hint: `${formatCount(data?.campaigns_sent)} sent`
                  },
                  { label: 'Open rate', value: `${(data?.open_rate || 0).toFixed(1)}%`, hint: 'Opens per email sent' },
                  {
                    label: 'Click rate',
                    value: `${(data?.click_rate || 0).toFixed(1)}%`,
                    hint: 'Clicks per email sent'
                  }
                ]
              : ownEmailTotals(data))
          ]}
        />
      </PageBand>

      {failed && <LoadError onRetry={reload} />}

      {data && (
        <SetupGuide
          title='Set up email'
          storagePrefix='onboarding'
          steps={[
            {
              id: 'create_email',
              title: 'Create an email',
              description: 'Start from a template or a blank page.',
              action: 'Create email',
              href: '/campaigns/create',
              done: data.total_campaigns > 0
            },
            {
              id: 'add_subscribers',
              title: 'Add subscribers',
              description: 'Import a file or add people one by one.',
              action: 'Add subscribers',
              href: '/subscribers/list',
              done: data.total_subscribers > 0
            },
            {
              id: 'connect_domain',
              title: 'Connect your domain',
              description: 'Send from your own address so emails reach the inbox.',
              action: 'Connect domain',
              href: '/settings?tab=domains',
              done: Boolean(data.verified_domains)
            }
          ]}
        />
      )}

      {hasActivity && <ActivityPanel channel='email' />}

      <Grid container spacing={6}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <RecentCampaigns
            loading={loading}
            rows={campaigns
              .slice(0, 5)
              .map(campaign => (shared ? emailCampaignRow : ownEmailCampaignRow)(campaign, `/${locale}`))}
            reachedLabel={shared ? 'Opened' : undefined}
            countLabels={[shared ? 'Clicks' : 'Not delivered']}
            allHref={`/${locale}/campaigns/list`}
            createHref={`/${locale}/campaigns/create`}
          />
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <Panel
            title='Subscribers by list'
            link={{ label: `All lists${data ? ` (${formatCount(data.total_lists)})` : ''}`, href: `/${locale}/lists` }}
          >
            {!loading && lists.length === 0 ? (
              <EmptyState icon='tabler-list' title='No lists yet'>
                Lists group your subscribers, so you can email some of them and not others.
              </EmptyState>
            ) : (
              <MeterList loading={loading} showShare={false} meters={listMeters(lists, loading)} />
            )}
          </Panel>
        </Grid>
      </Grid>
    </div>
  )
}

export default EmailDashboard
