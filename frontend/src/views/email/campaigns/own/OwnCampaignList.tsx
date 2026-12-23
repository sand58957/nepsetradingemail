'use client'

// React Imports
import { useEffect, useState } from 'react'

// Next Imports
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'

// MUI Imports
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import TablePagination from '@mui/material/TablePagination'
import TextField from '@mui/material/TextField'

// Third-party Imports
import classnames from 'classnames'

// Type Imports
import type { OwnCampaign } from '@/services/ownCampaigns'

// Component Imports
import EmptyState from '@components/dashboard/EmptyState'
import LoadError from '@components/dashboard/LoadError'
import PageHeader from '@components/dashboard/PageHeader'
import StatusChip from '@components/dashboard/StatusChip'
import TableMessage from '@components/dashboard/TableMessage'

// Hook Imports
import useLoad from '@/hooks/useLoad'

// Service Imports
import ownCampaignService from '@/services/ownCampaigns'

// Util Imports
import { formatCount, formatDateTime, formatDay } from '@components/dashboard/format'

// Style Imports
import dashboardStyles from '@components/dashboard/dashboard.module.css'
import styles from './Own.module.css'

const perPage = 20

const statuses = [
  ['', 'All'],
  ['draft', 'Draft'],
  ['scheduled', 'Scheduled'],
  ['running', 'Sending'],
  ['paused', 'Paused'],
  ['finished', 'Finished'],
  ['cancelled', 'Cancelled']
]

const whenOf = ({ status, send_at: sendAt, started_at: startedAt, created_at: createdAt }: OwnCampaign) => {
  if (startedAt) return `Sent ${formatDateTime(startedAt)}`
  if (status === 'scheduled' && sendAt) return `Goes out ${formatDateTime(sendAt)}`

  return `Written ${formatDay(createdAt)}`
}

/** The email campaigns of a customer */
const OwnCampaignList = () => {
  // Hooks
  const router = useRouter()
  const { lang } = useParams()
  const locale = String(lang)

  // States
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const [problem, setProblem] = useState('')
  const [menu, setMenu] = useState<{ anchor: HTMLElement; campaign: OwnCampaign } | null>(null)
  const [deleting, setDeleting] = useState<OwnCampaign | null>(null)

  const { data, loading, failed, reload } = useLoad(
    () => ownCampaignService.getAll({ page: page + 1, per_page: perPage, search, status }),
    `${page} ${status} ${search}`
  )

  // Vars
  const createHref = `/${locale}/campaigns/create`
  const campaigns = data?.results ?? []
  const sending = campaigns.some(campaign => campaign.status === 'running')

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(typed.trim())
      setPage(0)
    }, 300)

    return () => clearTimeout(timer)
  }, [typed])

  // The numbers move while one is sending
  useEffect(() => {
    if (!sending) return

    const timer = setInterval(() => !document.hidden && reload(), 5000)

    return () => clearInterval(timer)
  }, [sending, reload])

  const run = async (action: () => Promise<void>) => {
    setProblem('')

    try {
      await action()
    } catch (error: any) {
      setProblem(error?.response?.data?.message || 'That didn’t work. Please try again.')
    }
  }

  return (
    <div className='flex flex-col gap-6'>
      <PageHeader
        channel='email'
        title='Email campaigns'
        description='Newsletters and offers to your own subscribers'
        actions={
          <Button component={Link} href={createHref} variant='contained'>
            Create campaign
          </Button>
        }
      />

      {problem && (
        <Alert severity='error' onClose={() => setProblem('')}>
          {problem}
        </Alert>
      )}
      {failed && <LoadError onRetry={reload} message='We couldn’t load your campaigns.' />}

      {loading && !data && (
        <div className='flex justify-center p-16'>
          <CircularProgress aria-label='Loading' />
        </div>
      )}

      {data && !data.total && !search && !status && (
        <Card>
          <EmptyState
            icon='tabler-send'
            title='No campaigns yet'
            action={
              <Button component={Link} href={createHref} variant='contained'>
                Create your first campaign
              </Button>
            }
          >
            Write one email and send it to everyone on a list. You see here who got it.
          </EmptyState>
        </Card>
      )}

      {data && (data.total > 0 || search || status) && (
        <Card>
          <div className={styles.search}>
            <TextField
              size='small'
              placeholder='Search campaigns'
              value={typed}
              onChange={event => setTyped(event.target.value)}
              slotProps={{
                htmlInput: { 'aria-label': 'Search campaigns' },
                input: {
                  startAdornment: (
                    <InputAdornment position='start'>
                      <i className='tabler-search' />
                    </InputAdornment>
                  )
                }
              }}
            />
            <TextField
              select
              size='small'
              label='Status'
              value={status}
              className='sm:is-44'
              onChange={event => {
                setStatus(event.target.value)
                setPage(0)
              }}
              slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
            >
              {statuses.map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
          </div>

          <div className={dashboardStyles.campaignsBox}>
            {campaigns.length ? (
              <table className={classnames(dashboardStyles.campaigns, styles.list)}>
                <thead>
                  <tr>
                    <th scope='col'>Campaign</th>
                    <th scope='col'>Status</th>
                    <th scope='col' className={dashboardStyles.number}>
                      Sent
                    </th>
                    <th scope='col' className={dashboardStyles.number}>
                      Not delivered
                    </th>
                    <th scope='col'>
                      <span className='sr-only'>More</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map(campaign => (
                    <tr key={campaign.id}>
                      <td className='[overflow-wrap:anywhere]'>
                        <Link href={`/${locale}/campaigns/${campaign.id}`} className={dashboardStyles.campaignName}>
                          {campaign.name}
                        </Link>
                        <span className={dashboardStyles.campaignMeta}>{whenOf(campaign)}</span>
                      </td>
                      <td>
                        <StatusChip status={campaign.status} />
                      </td>
                      <td data-label='Sent' className={dashboardStyles.number}>
                        {campaign.to_send ? `${formatCount(campaign.sent)} of ${formatCount(campaign.to_send)}` : '–'}
                      </td>
                      <td data-label='Not delivered' className={dashboardStyles.number}>
                        {campaign.to_send ? formatCount(campaign.failed) : '–'}
                      </td>
                      <td className='text-end'>
                        <IconButton
                          aria-label={`More for ${campaign.name}`}
                          aria-haspopup='menu'
                          onClick={event => setMenu({ anchor: event.currentTarget, campaign })}
                        >
                          <i className='tabler-dots-vertical' />
                        </IconButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <TableMessage>
                <p className='p-8 text-center text-textSecondary'>No campaign fits your search</p>
              </TableMessage>
            )}
            {data.total > perPage && (
              <TablePagination
                component='div'
                count={data.total}
                page={page}
                rowsPerPage={perPage}
                rowsPerPageOptions={[]}
                onPageChange={(_, next) => setPage(next)}
              />
            )}
          </div>
        </Card>
      )}

      <Menu anchorEl={menu?.anchor} open={!!menu} onClose={() => setMenu(null)}>
        <MenuItem
          onClick={() => {
            const id = menu?.campaign.id

            setMenu(null)
            if (id) run(async () => router.push(`/${locale}/campaigns/${(await ownCampaignService.copy(id)).id}`))
          }}
        >
          Make a copy
        </MenuItem>
        <MenuItem
          disabled={menu?.campaign.status === 'running'}
          onClick={() => {
            setDeleting(menu?.campaign ?? null)
            setMenu(null)
          }}
        >
          Delete
        </MenuItem>
      </Menu>

      <Dialog open={!!deleting} onClose={() => setDeleting(null)}>
        <DialogTitle>Delete {deleting?.name}?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {deleting?.status === 'scheduled' && 'It won’t go out. '}
            The email, its numbers and the list of who got it go for good. You can’t undo this.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button color='secondary' onClick={() => setDeleting(null)}>
            Keep it
          </Button>
          <Button
            color='error'
            variant='contained'
            onClick={() => {
              const id = deleting?.id

              setDeleting(null)
              if (id) {
                run(async () => {
                  await ownCampaignService.delete(id)
                  await reload()
                })
              }
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

export default OwnCampaignList
