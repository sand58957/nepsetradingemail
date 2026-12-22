'use client'

// React Imports
import { useState } from 'react'

// Next Imports
import Link from 'next/link'
import { useParams } from 'next/navigation'

// MUI Imports
import Card from '@mui/material/Card'
import Grid from '@mui/material/Grid'
import Skeleton from '@mui/material/Skeleton'

// Component Imports
import ActivityChart, { channelColor } from '@components/dashboard/ActivityChart'
import ActivityFigures from '@components/dashboard/ActivityFigures'
import ActivitySkeleton from '@components/dashboard/ActivitySkeleton'
import EmptyState from '@components/dashboard/EmptyState'
import LoadError from '@components/dashboard/LoadError'
import PageHeader from '@components/dashboard/PageHeader'
import Panel from '@components/dashboard/Panel'
import RangeControl from '@components/dashboard/RangeControl'
import RecentCampaigns from '@components/dashboard/RecentCampaigns'

// Type Imports
import type { Activity, ActivityCampaign, ActivityRange, ChannelActivity } from '@/services/dashboard'
import type { ChannelId } from '@configs/channels'

// Config Imports
import { channels as allChannels, getChannel } from '@configs/channels'

// Service Imports
import dashboardService from '@/services/dashboard'

// Hook Imports
import useLoad from '@/hooks/useLoad'

// Util Imports
import { changeOf, getRange } from '@components/dashboard/activity'
import { formatCount, formatDateTime, formatDay, formatPercent } from '@components/dashboard/format'

// Style Imports
import styles from '@components/dashboard/Activity.module.css'

const signs = { up: '+', down: '−', same: '' }

const campaignHref = (campaign: ActivityCampaign, locale: string) =>
  `/${locale}${campaign.channel === 'email' ? '' : getChannel(campaign.channel).home}/campaigns/${campaign.id}`

type ChannelTableProps = {
  activity: Activity
  channels: ChannelActivity[]
  locale: string
  onHighlight: (channel: ChannelId | null) => void
}

const ChannelTable = ({ activity, channels, locale, onHighlight }: ChannelTableProps) => {
  // Vars
  const most = Math.max(...channels.map(channel => channel.sent))
  const unused = activity.channels.filter(channel => !channel.ever_sent && !channel.unavailable)

  return (
    <div className={styles.channels}>
      <table>
        <thead>
          <tr>
            <th scope='col'>Channel</th>
            <th scope='col' className={styles.share}>
              <span className='sr-only'>Compared with the others</span>
            </th>
            <th scope='col'>Sent</th>
            <th scope='col' className={styles.versus}>
              Change
            </th>
            <th scope='col'>Delivered</th>
            <th scope='col' className={styles.contacts}>
              Contacts
            </th>
          </tr>
        </thead>
        <tbody onPointerLeave={() => onHighlight(null)}>
          {channels.map(channel => {
            const change = changeOf(channel.sent, channel.previous_sent)

            return (
              <tr
                key={channel.id}
                onPointerEnter={event => event.pointerType === 'mouse' && onHighlight(channel.id)}
                onFocus={() => onHighlight(channel.id)}
                onBlur={() => onHighlight(null)}
              >
                <th scope='row'>
                  <Link href={`/${locale}${getChannel(channel.id).home}`}>
                    <span className={styles.key} style={{ backgroundColor: channelColor(channel.id) }} />
                    {getChannel(channel.id).name}
                  </Link>
                </th>
                {channel.unavailable ? (
                  <td colSpan={5} className={styles.soft}>
                    Couldn’t load these numbers
                  </td>
                ) : (
                  <>
                    <td className={styles.share}>
                      {channel.sent > 0 && (
                        <span
                          style={{
                            inlineSize: `${(channel.sent / most) * 100}%`,
                            backgroundColor: channelColor(channel.id)
                          }}
                        />
                      )}
                    </td>
                    <td>{formatCount(channel.sent)}</td>
                    <td className={`${styles.versus} ${styles.soft}`}>
                      {change ? `${signs[change.direction]}${change.text}` : '–'}
                    </td>
                    <td>
                      {channel.delivered === null || channel.sent === 0
                        ? '–'
                        : formatPercent(channel.delivered, channel.sent)}
                    </td>
                    <td className={`${styles.contacts} ${styles.soft}`}>{formatCount(channel.contacts)}</td>
                  </>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
      {unused.length > 0 && (
        <p className={styles.unused}>
          Not used yet
          {unused.map(channel => (
            <Link key={channel.id} href={`/${locale}${getChannel(channel.id).home}`}>
              {getChannel(channel.id).name}
            </Link>
          ))}
        </p>
      )}
    </div>
  )
}

const FirstCampaign = ({ locale }: { locale: string }) => (
  <Panel title='Send your first campaign'>
    <p className='mbe-4'>Choose how you want to reach people. You can add the other channels later.</p>
    <ul className={styles.starts}>
      {allChannels.map(channel => (
        <li key={channel.id}>
          <Link href={`/${locale}${channel.home}`}>
            <i className={channel.icon} aria-hidden='true' />
            <div>
              <strong>{channel.name}</strong>
              <span>{channel.createHint}</span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  </Panel>
)

const HomeDashboard = () => {
  // States
  const [range, setRange] = useState<ActivityRange>('30d')
  const [highlight, setHighlight] = useState<ChannelId | null>(null)

  // Hooks
  const params = useParams()
  const { data, loading, failed, reload } = useLoad(() => dashboardService.getActivity(range), range)

  // Vars
  const locale = String(params.lang)
  const used = data?.channels.filter(channel => channel.ever_sent || channel.unavailable) ?? []
  const waiting = data?.waiting ?? []
  const isNew = data !== null && used.length === 0

  return (
    <div className='flex flex-col gap-6'>
      <PageHeader
        title='Home'
        description='How your campaigns are doing, on every channel'
        actions={!isNew && <RangeControl value={range} onChange={setRange} />}
      />

      {failed && <LoadError onRetry={reload} message='We couldn’t load your numbers. Please try again.' />}

      {isNew ? (
        <FirstCampaign locale={locale} />
      ) : data ? (
        <Card component='section' className={styles.panel} aria-label='Messages sent over time' aria-busy={loading}>
          <ActivityFigures activity={data} label='Messages sent' />
          <ActivityChart
            activity={data}
            highlight={highlight}
            busy={loading}
            emptyText={`Nothing sent ${getRange(data.range).within}`}
          />
          <ChannelTable activity={data} channels={used} locale={locale} onHighlight={setHighlight} />
        </Card>
      ) : (
        !failed && (
          <Card className={styles.panel} aria-busy='true'>
            <ActivitySkeleton label='Messages sent' />
            <Skeleton variant='rounded' height={240} />
          </Card>
        )
      )}

      {(data ? !isNew || waiting.length > 0 : !failed) && (
        <Grid container spacing={6}>
          {!isNew && (
            <Grid size={{ xs: 12, lg: 8 }}>
              <RecentCampaigns
                title='Latest campaigns'
                loading={!data && loading}
                rows={(data?.recent ?? []).map(campaign => ({
                  id: campaign.id,
                  name: campaign.name,
                  status: campaign.status,
                  channel: getChannel(campaign.channel).name,
                  date: campaign.date,
                  href: campaignHref(campaign, locale),
                  sent: campaign.sent,
                  target: campaign.target,
                  reached: campaign.delivered,
                  counts: [campaign.failed]
                }))}
                reachedLabel='Delivered'
                countLabels={['Failed']}
              />
            </Grid>
          )}
          <Grid size={{ xs: 12, lg: isNew ? 12 : 4 }}>
            <Panel title='Not sent yet' flush>
              {!data && loading ? (
                <div className='pli-6 pbe-6'>
                  {[1, 2, 3].map(row => (
                    <Skeleton key={row} height={56} />
                  ))}
                </div>
              ) : waiting.length === 0 ? (
                <EmptyState icon='tabler-calendar-event' title='Nothing waiting'>
                  Campaigns you schedule, and drafts you haven’t finished, are listed here.
                </EmptyState>
              ) : (
                <ul className={styles.waiting}>
                  {waiting.map(campaign => (
                    <li key={`${campaign.channel}-${campaign.id}`}>
                      <Link href={campaignHref(campaign, locale)}>{campaign.name}</Link>
                      <p>
                        {getChannel(campaign.channel).name} ·{' '}
                        {campaign.status === 'scheduled' && campaign.scheduled_at
                          ? `Goes out ${formatDateTime(campaign.scheduled_at)}`
                          : `Draft from ${formatDay(campaign.date)}`}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </Grid>
        </Grid>
      )}
    </div>
  )
}

export default HomeDashboard
