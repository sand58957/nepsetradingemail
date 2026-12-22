'use client'

// React Imports
import { useCallback, useEffect, useState } from 'react'
import type { MouseEvent } from 'react'

// Next Imports
import Link from 'next/link'
import { useParams } from 'next/navigation'

// MUI Imports
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import LinearProgress from '@mui/material/LinearProgress'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Snackbar from '@mui/material/Snackbar'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TablePagination from '@mui/material/TablePagination'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'

// Component Imports
import EmptyState from './EmptyState'
import LoadError from './LoadError'
import PageHeader from './PageHeader'
import StatusChip from './StatusChip'

// Type Imports
import type { ChannelCampaign, ContactChannelId } from './channelScreens'

// Config Imports
import { getChannel } from '@configs/channels'

// Util Imports
import { formatCount, formatDay } from './format'

type Query = { page: number; per_page: number; query?: string; status?: string }

type Props = {
  channel: ContactChannelId
  load: (query: Query) => Promise<{ data: { results: ChannelCampaign[]; total: number } }>
  remove: (id: number) => Promise<void>
}

const statuses = ['draft', 'scheduled', 'sending', 'sent', 'paused', 'failed']

// Draft campaigns have no numbers yet, and a column of zeros reads as failure
const countOrDash = (count?: number) => (count ? formatCount(count) : '–')

const ChannelCampaigns = ({ channel: id, load, remove }: Props) => {
  // States
  const [campaigns, setCampaigns] = useState<ChannelCampaign[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [searchTerm, setSearchTerm] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [menu, setMenu] = useState<{ anchor: HTMLElement; campaign: ChannelCampaign } | null>(null)
  const [toDelete, setToDelete] = useState<ChannelCampaign | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success'
  })

  // Hooks
  const { lang: locale } = useParams()

  // Vars
  const channel = getChannel(id)
  const base = `/${locale}${channel.home}/campaigns`
  const createHref = `/${locale}${channel.createHref}`
  const filtered = Boolean(query || status)
  const lastColumn = { whatsapp: 'Read', sms: 'Credits', 'phone-sms': null, telegram: null, messenger: null }[id]

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(searchTerm)
      setPage(0)
    }, 400)

    return () => clearTimeout(timer)
  }, [searchTerm])

  const fetchCampaigns = useCallback(async () => {
    setLoading(true)
    setFailed(false)

    try {
      const { data } = await load({
        page: page + 1,
        per_page: rowsPerPage,
        query: query || undefined,
        status: status || undefined
      })

      setCampaigns(data?.results ?? [])
      setTotal(data?.total ?? 0)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [load, page, rowsPerPage, query, status])

  useEffect(() => {
    fetchCampaigns()
  }, [fetchCampaigns])

  const handleDelete = async () => {
    if (!toDelete) return

    setDeleting(true)

    try {
      await remove(toDelete.id)
      setSnackbar({ open: true, message: 'Campaign deleted', severity: 'success' })
      setDeleteOpen(false)
      fetchCampaigns()
    } catch {
      setSnackbar({ open: true, message: 'Couldn’t delete the campaign. Try again.', severity: 'error' })
    } finally {
      setDeleting(false)
    }
  }

  const createButton = (
    <Button component={Link} href={createHref} variant='contained'>
      New campaign
    </Button>
  )

  return (
    <div className='flex flex-col gap-6'>
      <PageHeader
        channel={id}
        title={`${channel.name} campaigns`}
        description={loading && !total ? undefined : `${formatCount(total)} in total`}
        actions={createButton}
      />

      {failed && <LoadError onRetry={fetchCampaigns} />}

      <Card>
        <div className='flex flex-wrap gap-4 p-5'>
          <TextField
            size='small'
            type='search'
            className='is-full sm:is-72'
            placeholder='Search campaigns'
            value={searchTerm}
            onChange={event => setSearchTerm(event.target.value)}
            slotProps={{
              htmlInput: { 'aria-label': 'Search campaigns' },
              input: {
                startAdornment: (
                  <InputAdornment position='start'>
                    <i className='tabler-search text-lg' />
                  </InputAdornment>
                )
              }
            }}
          />
          <TextField
            select
            size='small'
            className='is-full sm:is-44'
            value={status}
            onChange={event => {
              setStatus(event.target.value)
              setPage(0)
            }}
            slotProps={{
              select: { displayEmpty: true, SelectDisplayProps: { 'aria-label': 'Filter by status' } }
            }}
          >
            <MenuItem value=''>All statuses</MenuItem>
            {statuses.map(value => (
              <MenuItem key={value} value={value}>
                {value.charAt(0).toUpperCase() + value.slice(1)}
              </MenuItem>
            ))}
          </TextField>
        </div>

        {loading ? (
          <div className='flex justify-center plb-16'>
            <CircularProgress aria-label='Loading campaigns' />
          </div>
        ) : failed ? null : campaigns.length === 0 ? (
          filtered ? (
            <EmptyState icon='tabler-search' title='No campaigns match'>
              Try another word or status.
            </EmptyState>
          ) : (
            <EmptyState icon='tabler-send' title='No campaigns yet' action={createButton}>
              The campaigns you create appear here with their results.
            </EmptyState>
          )
        ) : (
          <>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Campaign</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align='right' className='max-sm:hidden'>
                      Recipients
                    </TableCell>
                    <TableCell align='right'>Sent</TableCell>
                    <TableCell align='right' className='max-sm:hidden'>
                      Delivered
                    </TableCell>
                    <TableCell align='right' className='max-md:hidden'>
                      Failed
                    </TableCell>
                    {lastColumn && (
                      <TableCell align='right' className='max-md:hidden'>
                        {lastColumn}
                      </TableCell>
                    )}
                    <TableCell className='max-md:hidden'>Created</TableCell>
                    <TableCell>
                      <span className='sr-only'>Actions</span>
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {campaigns.map(campaign => (
                    <TableRow key={campaign.id} hover>
                      <TableCell>
                        <Link
                          href={`${base}/${campaign.id}`}
                          className='font-medium text-textPrimary hover:underline wrap-anywhere'
                        >
                          {campaign.name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <StatusChip status={campaign.status} />
                      </TableCell>
                      <TableCell align='right' className='max-sm:hidden tabular-nums'>
                        {countOrDash(campaign.total_targets)}
                      </TableCell>
                      <TableCell align='right' className='tabular-nums'>
                        {countOrDash(campaign.sent_count)}
                        {campaign.status === 'sending' && Boolean(campaign.total_targets) && (
                          <LinearProgress
                            variant='determinate'
                            aria-label='Sent so far'
                            value={Math.min(100, (campaign.sent_count / campaign.total_targets!) * 100)}
                            className='mbs-1'
                          />
                        )}
                      </TableCell>
                      <TableCell align='right' className='max-sm:hidden tabular-nums'>
                        {campaign.sent_count > 0
                          ? `${Math.round((campaign.delivered_count / campaign.sent_count) * 100)}%`
                          : '–'}
                      </TableCell>
                      <TableCell align='right' className='max-md:hidden tabular-nums'>
                        {countOrDash(campaign.failed_count)}
                      </TableCell>
                      {lastColumn && (
                        <TableCell align='right' className='max-md:hidden tabular-nums'>
                          {countOrDash(id === 'whatsapp' ? campaign.read_count : campaign.credits_used)}
                        </TableCell>
                      )}
                      <TableCell className='max-md:hidden whitespace-nowrap'>
                        {formatDay(campaign.created_at)}
                      </TableCell>
                      <TableCell align='right'>
                        <IconButton
                          size='small'
                          aria-label={`Actions for ${campaign.name}`}
                          aria-haspopup='menu'
                          onClick={(event: MouseEvent<HTMLElement>) =>
                            setMenu({ anchor: event.currentTarget, campaign })
                          }
                        >
                          <i className='tabler-dots-vertical' />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              component='div'
              count={total}
              rowsPerPage={rowsPerPage}
              page={page}
              onPageChange={(_, newPage) => setPage(newPage)}
              onRowsPerPageChange={event => {
                setRowsPerPage(parseInt(event.target.value, 10))
                setPage(0)
              }}
              rowsPerPageOptions={[10, 25, 50, 100]}
            />
          </>
        )}
      </Card>

      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={() => setMenu(null)}>
        <MenuItem component={Link} href={`${base}/${menu?.campaign.id}`} className='gap-2'>
          <i className='tabler-eye text-lg' />
          Open
        </MenuItem>
        <MenuItem
          className='gap-2'
          onClick={() => {
            setToDelete(menu?.campaign ?? null)
            setDeleteOpen(true)
            setMenu(null)
          }}
        >
          <i className='tabler-trash text-lg' />
          Delete
        </MenuItem>
      </Menu>

      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)}>
        <DialogTitle>Delete this campaign?</DialogTitle>
        <DialogContent>
          <Typography>“{toDelete?.name}” and its results will be deleted. You can’t undo this.</Typography>
        </DialogContent>
        <DialogActions>
          <Button color='secondary' onClick={() => setDeleteOpen(false)}>
            Keep campaign
          </Button>
          <Button variant='contained' color='error' onClick={handleDelete} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete campaign'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar(current => ({ ...current, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setSnackbar(current => ({ ...current, open: false }))}
          severity={snackbar.severity}
          variant='filled'
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </div>
  )
}

export default ChannelCampaigns
