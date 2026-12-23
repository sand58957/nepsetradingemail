// Next Imports
import Link from 'next/link'

// MUI Imports
import Button from '@mui/material/Button'
import Skeleton from '@mui/material/Skeleton'

// Component Imports
import EmptyState from './EmptyState'
import Panel from './Panel'
import StatusChip from './StatusChip'

// Util Imports
import { formatCount, formatDay, formatPercent } from './format'

// Style Imports
import styles from './dashboard.module.css'

export type CampaignRow = {
  id: number
  name: string
  status: string
  date: string
  href: string

  /** Named in lists that mix channels */
  channel?: string
  sent: number

  /** How many it is going to, shown while it is still sending */
  target?: number

  /** The result shown as a share of what was sent. null when the channel doesn't report it. */
  reached: number | null

  /** One figure for each of `countLabels` */
  counts: number[]
}

type Props = {
  title?: string
  rows: CampaignRow[]
  loading?: boolean

  /** Leave out when no campaign in the list reports it */
  reachedLabel?: string
  countLabels: string[]
  allHref?: string
  createHref?: string
}

const isSending = (status: string) => status === 'sending' || status === 'running'

const RecentCampaigns = ({
  title = 'Recent campaigns',
  rows,
  loading,
  reachedLabel,
  countLabels,
  allHref,
  createHref
}: Props) => (
  <Panel title={title} flush link={allHref && rows.length > 0 ? { label: 'All campaigns', href: allHref } : undefined}>
    {loading ? (
      <div className={styles.panelBody}>
        {[1, 2, 3, 4, 5].map(row => (
          <Skeleton key={row} height={56} />
        ))}
      </div>
    ) : rows.length === 0 ? (
      <EmptyState
        icon='tabler-send'
        title='No campaigns yet'
        action={
          createHref && (
            <Button component={Link} href={createHref} variant='outlined'>
              Create a campaign
            </Button>
          )
        }
      >
        Your campaigns and their results will be listed here.
      </EmptyState>
    ) : (
      <div className={styles.campaignsBox}>
        <table className={styles.campaigns}>
          <thead>
            <tr>
              <th scope='col'>Campaign</th>
              <th scope='col'>Status</th>
              <th scope='col' className={styles.number}>
                Sent
              </th>
              {reachedLabel && (
                <th scope='col' className={styles.rate}>
                  {reachedLabel}
                </th>
              )}
              {countLabels.map(label => (
                <th key={label} scope='col' className={styles.number}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={`${row.channel}-${row.id}`} data-unsent={row.sent > 0 ? undefined : ''}>
                <td>
                  <Link href={row.href} className={styles.campaignName}>
                    {row.name}
                  </Link>
                  <span className={styles.campaignMeta}>
                    {row.channel && `${row.channel} · `}
                    {formatDay(row.date)}
                    {isSending(row.status) && !!row.target && ` · ${formatPercent(row.sent, row.target)} sent so far`}
                  </span>
                </td>
                <td>
                  <StatusChip status={row.status} />
                </td>
                {row.sent > 0 ? (
                  <>
                    <td className={styles.number} data-label='Sent'>
                      {formatCount(row.sent)}
                    </td>
                    {reachedLabel && (
                      <td className={styles.rate} data-label={reachedLabel}>
                        {row.reached === null ? (
                          '–'
                        ) : (
                          <div className={styles.rateRow}>
                            <span className={styles.track} aria-hidden='true'>
                              <span
                                className={styles.fill}
                                style={{ inlineSize: `${Math.min(100, (row.reached / row.sent) * 100)}%` }}
                              />
                            </span>
                            <span>{formatPercent(row.reached, row.sent)}</span>
                          </div>
                        )}
                      </td>
                    )}
                    {countLabels.map((label, index) => (
                      <td key={label} className={styles.number} data-label={label}>
                        {formatCount(row.counts[index])}
                      </td>
                    ))}
                  </>
                ) : (
                  <td
                    colSpan={(reachedLabel ? 2 : 1) + countLabels.length}
                    className={styles.none}
                    data-label='Results'
                  >
                    Not sent yet
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </Panel>
)

export default RecentCampaigns
