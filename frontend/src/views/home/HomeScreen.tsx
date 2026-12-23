'use client'

// React Imports
import { useState } from 'react'

// Next Imports
import Link from 'next/link'

// MUI Imports
import Card from '@mui/material/Card'
import Grid from '@mui/material/Grid'
import Skeleton from '@mui/material/Skeleton'

// Component Imports
import ActivityChart, { channelColor } from '@components/dashboard/ActivityChart'
import ActivityFigures from '@components/dashboard/ActivityFigures'
import { FiguresSkeleton } from '@components/dashboard/ActivitySkeleton'
import { ChartCardSkeleton } from '@components/dashboard/ChartCard'
import CompareCard from '@components/dashboard/CompareCard'
import EmptyState from '@components/dashboard/EmptyState'
import HoursCard from '@components/dashboard/HoursCard'
import Insights, { InsightsSkeleton } from '@components/dashboard/Insights'
import LoadError from '@components/dashboard/LoadError'
import PageBand from '@components/dashboard/PageBand'
import PageHeader from '@components/dashboard/PageHeader'
import Panel from '@components/dashboard/Panel'
import RangeControl from '@components/dashboard/RangeControl'
import RecentCampaigns from '@components/dashboard/RecentCampaigns'

// Type Imports
import type { Activity, ActivityCampaign, ActivityRange, ChannelActivity } from '@/services/dashboard'
import type { ChannelId } from '@configs/channels'

// Config Imports
import { channels as allChannels, getChannel } from '@configs/channels'

// Util Imports
import { getRange } from '@components/dashboard/activity'
import { formatCount, formatDateTime, formatDay, formatPercent } from '@components/dashboard/format'

// Style Imports
import styles from '@components/dashboard/Activity.module.css'

/** Turns a page of the dashboard into an address */
type LinkTo = (page: string) => string

const campaignPage = (campaign: ActivityCampaign) =>
  `${campaign.channel === 'email' ? '' : getChannel(campaign.channel).home}/campaigns/${campaign.id}`

type ChannelTableProps = {
  activity: Activity
  channels: ChannelActivity[]
  linkTo: LinkTo
  onHighlight: (channel: ChannelId | null) => void
}

/** The shape of one channel's sending, on its own scale. The chart above and its table have the numbers. */
const Sparkline = ({ series, color }: { series: number[]; color: string }) => {
  const most = Math.max(...series, 1)

  return (
    <span className={styles.spark} aria-hidden='true'>
      {series.map((sent, index) => (
        <span
          key={index}
          style={sent > 0 ? { blockSize: `${Math.max((sent / most) * 100, 12)}%`, backgroundColor: color } : undefined}
        />
      ))}
    </span>
  )
}

const ChannelTable = ({ activity, channels, linkTo, onHighlight }: ChannelTableProps) => {
  // Vars
  const unused = activity.channels.filter(channel => !channel.ever_sent && !channel.unavailable)

  return (
    <div className={styles.channels}>
      <table>
        <thead>
          <tr>
            <th scope='col'>Channel</th>
            <th scope='col' className={styles.trend}>
              Over the period
            </th>
            <th scope='col'>Sent</th>
            <th scope='col' className={styles.reached}>
              Delivered
            </th>
            <th scope='col' className={styles.contacts}>
              Contacts
            </th>
          </tr>
        </thead>
        <tbody onPointerLeave={() => onHighlight(null)}>
          {channels.map(channel => (
            <tr
              key={channel.id}
              onPointerEnter={event => event.pointerType === 'mouse' && onHighlight(channel.id)}
              onFocus={() => onHighlight(channel.id)}
              onBlur={() => onHighlight(null)}
            >
              <th scope='row'>
                <Link href={linkTo(getChannel(channel.id).home)}>
                  <span className={styles.key} style={{ backgroundColor: channelColor(channel.id) }} />
                  {getChannel(channel.id).name}
                </Link>
              </th>
              {channel.unavailable ? (
                <td colSpan={4} className={styles.soft}>
                  Couldn’t load these numbers
                </td>
              ) : (
                <>
                  <td className={styles.trend}>
                    <Sparkline series={channel.series} color={channelColor(channel.id)} />
                  </td>
                  <td>{formatCount(channel.sent)}</td>
                  <td className={styles.reached}>
                    {channel.delivered === null || channel.sent === 0
                      ? '–'
                      : formatPercent(channel.delivered, channel.sent)}
                  </td>
                  <td className={`${styles.contacts} ${styles.soft}`}>{formatCount(channel.contacts)}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {unused.length > 0 && (
        <p className={styles.unused}>
          Not used yet
          {unused.map(channel => (
            <Link key={channel.id} href={linkTo(getChannel(channel.id).home)}>
              {getChannel(channel.id).name}
            </Link>
          ))}
        </p>
      )}
    </div>
  )
}

const FirstCampaign = ({ linkTo }: { linkTo: LinkTo }) => (
  <Panel title='Send your first campaign'>
    <p className='mbe-4'>Choose how you want to reach people. You can add the other channels later.</p>
    <ul className={styles.starts}>
      {allChannels.map(channel => (
        <li key={channel.id}>
          <Link href={linkTo(channel.home)}>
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

type Props = {
  /** null until it has loaded */
  data: Activity | null
  loading: boolean
  failed?: boolean
  onRetry?: () => void
  range: ActivityRange
  onRange: (range: ActivityRange) => void
  linkTo: LinkTo

  /** Inside another page, which has a title of its own */
  embedded?: boolean
}

/** All of Home, for any numbers. The homepage shows it with a made-up shop's. */
const HomeScreen = ({ data, loading, failed, onRetry, range, onRange, linkTo, embedded }: Props) => {
  // States
  const [highlight, setHighlight] = useState<ChannelId | null>(null)

  // Vars
  const used = data?.channels.filter(channel => channel.ever_sent || channel.unavailable) ?? []
  const waiting = data?.waiting ?? []
  const isNew = data !== null && used.length === 0

  return (
    <div className='flex flex-col gap-6'>
      <Card component='section' className={styles.hero} aria-label='Messages sent over time' aria-busy={loading}>
        <PageBand>
          <PageHeader
            title='Home'
            embedded={embedded}
            description='How your campaigns are doing, on every channel'
            actions={!isNew && <RangeControl value={range} onChange={onRange} />}
          />
          {data && !isNew && <ActivityFigures activity={data} label='Messages sent' />}
          {!data && !failed && <FiguresSkeleton label='Messages sent' />}
        </PageBand>
        {data && !isNew && (
          <div className={styles.panel}>
            <div className={styles.beside}>
              <ActivityChart
                activity={data}
                highlight={highlight}
                busy={loading}
                emptyText={`Nothing sent ${getRange(data.range).within}`}
              />
              <CompareCard
                channels={used.filter(channel => !channel.unavailable)}
                range={data.range}
                onHighlight={setHighlight}
                busy={loading}
              />
            </div>
            <ChannelTable activity={data} channels={used} linkTo={linkTo} onHighlight={setHighlight} />
          </div>
        )}
        {!data && !failed && (
          <div className={styles.panel}>
            <Skeleton variant='rounded' className={styles.chartSkeleton} />
            <Skeleton variant='rounded' height={240} />
          </div>
        )}
      </Card>

      {failed && onRetry && <LoadError onRetry={onRetry} message='We couldn’t load your numbers. Please try again.' />}
      {isNew && <FirstCampaign linkTo={linkTo} />}

      {data && !isNew && <Insights activity={data} busy={loading} />}
      {!data && !failed && <InsightsSkeleton />}

      {(data ? !isNew || waiting.length > 0 : !failed) && (
        <Grid container spacing={6}>
          {!isNew && (
            <Grid size={{ xs: 12, lg: 8 }}>
              {data ? (
                <HoursCard activity={data} busy={loading} />
              ) : (
                <ChartCardSkeleton title='When your messages go out' />
              )}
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
                      <Link href={linkTo(campaignPage(campaign))}>{campaign.name}</Link>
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

      {!isNew && !(failed && !data) && (
        <RecentCampaigns
          title='Latest campaigns'
          loading={!data && loading}
          rows={(data?.recent ?? []).map(campaign => ({
            id: campaign.id,
            name: campaign.name,
            status: campaign.status,
            channel: getChannel(campaign.channel).name,
            date: campaign.date,
            href: linkTo(campaignPage(campaign)),
            sent: campaign.sent,
            target: campaign.target,
            reached: campaign.delivered,
            counts: [campaign.failed]
          }))}
          reachedLabel='Delivered'
          countLabels={['Failed']}
        />
      )}
    </div>
  )
}

export default HomeScreen
