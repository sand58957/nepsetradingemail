'use client'

// React Imports
import { useState, useEffect, useMemo } from 'react'

// Next Imports
import { useRouter, useParams } from 'next/navigation'

// MUI Imports
import Grid from '@mui/material/Grid'
import Card from '@mui/material/Card'
import CardHeader from '@mui/material/CardHeader'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import CircularProgress from '@mui/material/CircularProgress'
import LinearProgress from '@mui/material/LinearProgress'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import TextField from '@mui/material/TextField'
import Snackbar from '@mui/material/Snackbar'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'

// Component Imports
import PageHeader from '@components/dashboard/PageHeader'
import StatStrip from '@components/dashboard/StatStrip'
import StatusChip from '@components/dashboard/StatusChip'

// Util Imports
import { formatCount, formatDateTime } from '@components/dashboard/format'

// Service Imports
import smsService from '@/services/sms'

// Type Imports
import type { SMSCampaign, SMSCampaignRecipient, SMSNetworkBreakdown } from '@/types/sms'

interface SMSCampaignDetailProps {
  id: string
}

const SMSCampaignDetail = ({ id }: SMSCampaignDetailProps) => {
  const router = useRouter()
  const { lang } = useParams()
  const locale = (lang as string) || 'en'

  const [campaign, setCampaign] = useState<SMSCampaign | null>(null)
  const [statusBreakdown, setStatusBreakdown] = useState<{ status: string; count: number }[]>([])
  const [networkBreakdown, setNetworkBreakdown] = useState<SMSNetworkBreakdown[]>([])
  const [recipients, setRecipients] = useState<SMSCampaignRecipient[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Test dialog
  const [testDialogOpen, setTestDialogOpen] = useState(false)
  const [testPhone, setTestPhone] = useState('')
  const [testingSend, setTestingSend] = useState(false)

  // Send confirmation
  const [sendDialogOpen, setSendDialogOpen] = useState(false)
  const [sending, setSending] = useState(false)

  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success'
  })

  useEffect(() => {
    const fetchCampaign = async () => {
      setLoading(true)
      setError(null)

      try {
        const response = await smsService.getCampaign(Number(id))

        setCampaign(response.data.campaign)
        setStatusBreakdown(response.data.status_breakdown || [])
        setNetworkBreakdown(response.data.network_breakdown || [])
        setRecipients(response.data.recipients || [])
      } catch {
        setError('Failed to load campaign details')
      } finally {
        setLoading(false)
      }
    }

    fetchCampaign()
  }, [id])

  // Polling for sending campaigns
  useEffect(() => {
    if (!campaign || campaign.status !== 'sending') return

    const interval = setInterval(async () => {
      try {
        const response = await smsService.getCampaign(Number(id))

        setCampaign(response.data.campaign)
        setStatusBreakdown(response.data.status_breakdown || [])
        setNetworkBreakdown(response.data.network_breakdown || [])
        setRecipients(response.data.recipients || [])
      } catch {
        // Silently fail
      }
    }, 5000)

    return () => clearInterval(interval)
    // Keyed on status, not the whole campaign: the interval writes fresh state, and depending
    // on `campaign` would tear down and rebuild the poll on every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign?.status, id])

  // Stats
  const deliveryRate = useMemo(() => {
    if (!campaign || campaign.sent_count <= 0) return '0.0'

    return ((campaign.delivered_count / campaign.sent_count) * 100).toFixed(1)
  }, [campaign])

  const failRate = useMemo(() => {
    if (!campaign || campaign.sent_count <= 0) return '0.0'

    return ((campaign.failed_count / campaign.sent_count) * 100).toFixed(1)
  }, [campaign])

  // Test send
  const handleTestSend = async () => {
    if (!testPhone) {
      setSnackbar({ open: true, message: 'Please enter a phone number', severity: 'error' })

      return
    }

    setTestingSend(true)

    try {
      const response = await smsService.testCampaign(Number(id), testPhone)

      setSnackbar({
        open: true,
        message: `Test message sent! Status: ${response.data.status}, Credits: ${response.data.credits}`,
        severity: 'success'
      })
      setTestDialogOpen(false)
      setTestPhone('')
    } catch {
      setSnackbar({ open: true, message: 'Failed to send test message', severity: 'error' })
    } finally {
      setTestingSend(false)
    }
  }

  // Send campaign
  const handleSendCampaign = async () => {
    setSending(true)

    try {
      const response = await smsService.sendCampaign(Number(id))

      setSnackbar({
        open: true,
        message: `Campaign is now sending to ${response.data.total_targets} contacts`,
        severity: 'success'
      })
      setSendDialogOpen(false)

      // Refresh data
      const updated = await smsService.getCampaign(Number(id))

      setCampaign(updated.data.campaign)
    } catch {
      setSnackbar({ open: true, message: 'Failed to send campaign', severity: 'error' })
    } finally {
      setSending(false)
    }
  }

  // Pause campaign
  const handlePause = async () => {
    try {
      await smsService.pauseCampaign(Number(id))
      setSnackbar({ open: true, message: 'Campaign paused', severity: 'success' })

      // Refresh
      const updated = await smsService.getCampaign(Number(id))

      setCampaign(updated.data.campaign)
    } catch {
      setSnackbar({ open: true, message: 'Failed to pause campaign', severity: 'error' })
    }
  }

  // Resume campaign
  const handleResume = async () => {
    try {
      await smsService.resumeCampaign(Number(id))
      setSnackbar({ open: true, message: 'Campaign resumed', severity: 'success' })

      // Refresh
      const updated = await smsService.getCampaign(Number(id))

      setCampaign(updated.data.campaign)
    } catch {
      setSnackbar({ open: true, message: 'Failed to resume campaign', severity: 'error' })
    }
  }

  if (loading) {
    return (
      <div className='flex justify-center items-center py-16'>
        <CircularProgress size={32} />
        <Typography className='ml-3' color='text.secondary'>
          Loading campaign...
        </Typography>
      </div>
    )
  }

  if (error || !campaign) {
    return (
      <Card>
        <CardContent className='text-center py-16'>
          <Typography color='error' className='mb-4'>
            {error || 'Campaign not found'}
          </Typography>
          <Button variant='outlined' onClick={() => router.push(`/${locale}/sms/campaigns`)}>
            Back to campaigns
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <Grid container spacing={6}>
        {/* Campaign Header */}
        <Grid size={{ xs: 12 }}>
          <PageHeader
            channel='sms'
            title={campaign.name}
            status={<StatusChip status={campaign.status} />}
            back={{ label: 'Campaigns', href: `/${locale}/sms/campaigns` }}
            description={
              <>
                {' '}
                {campaign.started_at && (
                  <Typography variant='body2' color='text.secondary'>
                    Started {formatDateTime(campaign.started_at)}
                  </Typography>
                )}
                {campaign.scheduled_at && campaign.status === 'scheduled' && (
                  <Typography variant='body2' color='text.secondary'>
                    Scheduled for {formatDateTime(campaign.scheduled_at)}
                  </Typography>
                )}
              </>
            }
            actions={
              <>
                {campaign.status === 'draft' && (
                  <>
                    <Button
                      variant='outlined'
                      startIcon={<i className='tabler-test-pipe' />}
                      onClick={() => setTestDialogOpen(true)}
                    >
                      Test send
                    </Button>
                    <Button
                      variant='contained'
                      startIcon={<i className='tabler-send' />}
                      onClick={() => setSendDialogOpen(true)}
                    >
                      Send campaign
                    </Button>
                  </>
                )}
                {campaign.status === 'sending' && (
                  <Button
                    variant='outlined'
                    color='warning'
                    startIcon={<i className='tabler-player-pause' />}
                    onClick={handlePause}
                  >
                    Pause
                  </Button>
                )}
                {campaign.status === 'paused' && (
                  <Button variant='contained' startIcon={<i className='tabler-player-play' />} onClick={handleResume}>
                    Resume
                  </Button>
                )}
              </>
            }
          />
        </Grid>

        <Grid size={{ xs: 12 }}>
          <StatStrip
            stats={[
              {
                label: 'Messages sent',
                value: formatCount(campaign.sent_count),
                hint: `of ${formatCount(campaign.total_targets)} recipients`
              },
              {
                label: 'Delivered',
                value: `${deliveryRate}%`,
                hint: `${formatCount(campaign.delivered_count)} messages`
              },
              { label: 'Failed', value: `${failRate}%`, hint: `${formatCount(campaign.failed_count)} messages` },
              { label: 'Credits used', value: formatCount(campaign.credits_used) }
            ]}
          />
        </Grid>

        {/* Sending Progress */}
        {campaign.status === 'sending' && campaign.total_targets > 0 && (
          <Grid size={{ xs: 12 }}>
            <Card>
              <CardHeader title='Sending progress' />
              <CardContent>
                <div className='flex flex-col gap-2'>
                  <div className='flex items-center justify-between'>
                    <Typography>
                      {formatCount(campaign.sent_count)} of {formatCount(campaign.total_targets)} messages sent
                    </Typography>
                    <Typography className='font-medium'>
                      {((campaign.sent_count / campaign.total_targets) * 100).toFixed(0)}%
                    </Typography>
                  </div>
                  <LinearProgress
                    variant='determinate'
                    value={(campaign.sent_count / campaign.total_targets) * 100}
                    sx={{ height: 8, borderRadius: 4 }}
                  />
                </div>
              </CardContent>
            </Card>
          </Grid>
        )}

        {/* Message Preview */}
        {campaign.message_text && (
          <Grid size={{ xs: 12, md: 6 }}>
            <Card>
              <CardHeader title='Message' />
              <CardContent>
                <Box
                  className='p-4 rounded'
                  sx={{
                    backgroundColor: 'action.hover',
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: '12px'
                  }}
                >
                  <Typography variant='body2' sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                    {campaign.message_text}
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        )}

        {/* Network Breakdown */}
        {networkBreakdown.length > 0 && (
          <Grid size={{ xs: 12, md: campaign.message_text ? 6 : 6 }}>
            <Card>
              <CardHeader title='Network breakdown' subheader='Message distribution by carrier' />
              <CardContent>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Network</TableCell>
                      <TableCell align='right'>Messages</TableCell>
                      <TableCell align='right'>Credits</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {networkBreakdown.map(item => (
                      <TableRow key={item.network}>
                        <TableCell>
                          <Chip
                            label={item.network || 'Unknown'}
                            size='small'
                            variant='tonal'
                            color={
                              item.network === 'NTC'
                                ? 'primary'
                                : item.network === 'Ncell'
                                  ? 'success'
                                  : item.network === 'Smart'
                                    ? 'info'
                                    : 'default'
                            }
                          />
                        </TableCell>
                        <TableCell align='right'>
                          <Typography className='font-medium'>{item.count.toLocaleString()}</Typography>
                        </TableCell>
                        <TableCell align='right'>
                          <Typography>{item.credits.toLocaleString()}</Typography>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </Grid>
        )}

        {/* Status Breakdown */}
        {statusBreakdown.length > 0 && (
          <Grid size={{ xs: 12, md: 6 }}>
            <Card>
              <CardHeader title='Message status breakdown' />
              <CardContent>
                <Table>
                  <TableBody>
                    {statusBreakdown.map(item => (
                      <TableRow key={item.status}>
                        <TableCell>
                          <Chip
                            label={item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                            size='small'
                            variant='tonal'
                            color={
                              item.status === 'delivered'
                                ? 'success'
                                : item.status === 'failed'
                                  ? 'error'
                                  : item.status === 'sent' || item.status === 'submitted'
                                    ? 'info'
                                    : item.status === 'queued'
                                      ? 'warning'
                                      : 'default'
                            }
                          />
                        </TableCell>
                        <TableCell align='right'>
                          <Typography className='font-medium'>{item.count.toLocaleString()}</Typography>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </Grid>
        )}

        {/* Campaign Details */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardHeader title='Campaign details' />
            <CardContent>
              <Table>
                <TableBody>
                  <TableRow>
                    <TableCell className='font-medium'>Status</TableCell>
                    <TableCell>
                      <StatusChip status={campaign.status} />
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className='font-medium'>Total targets</TableCell>
                    <TableCell>
                      {campaign.total_targets > 0 ? campaign.total_targets.toLocaleString() : 'Not calculated yet'}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className='font-medium'>Credits used</TableCell>
                    <TableCell>{campaign.credits_used.toLocaleString()}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className='font-medium'>Created</TableCell>
                    <TableCell>{formatDateTime(campaign.created_at)}</TableCell>
                  </TableRow>
                  {campaign.started_at && (
                    <TableRow>
                      <TableCell className='font-medium'>Started</TableCell>
                      <TableCell>{formatDateTime(campaign.started_at)}</TableCell>
                    </TableRow>
                  )}
                  {campaign.completed_at && (
                    <TableRow>
                      <TableCell className='font-medium'>Completed</TableCell>
                      <TableCell>{formatDateTime(campaign.completed_at)}</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </Grid>

        {/* Recipients */}
        <Grid size={{ xs: 12 }}>
          <Card>
            <CardHeader
              title={`Recipients (${formatCount(recipients.length)})`}
              subheader={
                recipients.length === 0
                  ? 'No messages have been sent for this campaign yet'
                  : 'Individual message delivery status for each contact'
              }
            />
            <CardContent>
              {recipients.length === 0 ? (
                <div className='text-center py-8'>
                  <i className='tabler-users text-[48px] mb-3' style={{ color: 'var(--mui-palette-text-secondary)' }} />
                  <Typography color='text.secondary'>
                    {campaign.status === 'draft'
                      ? 'Recipients will appear here after you send the campaign.'
                      : 'No recipient messages found for this campaign.'}
                  </Typography>
                </div>
              ) : (
                <TableContainer>
                  <Table size='small'>
                    <TableHead>
                      <TableRow>
                        <TableCell>Contact</TableCell>
                        <TableCell>Phone</TableCell>
                        <TableCell>Status</TableCell>
                        <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>Network</TableCell>
                        <TableCell align='right' sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                          Credits
                        </TableCell>
                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Submitted</TableCell>
                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Delivered</TableCell>
                        <TableCell>Error</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {recipients.map(recipient => (
                        <TableRow key={recipient.id}>
                          <TableCell>
                            <Typography variant='body2' className='font-medium'>
                              {recipient.contact_name || '--'}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant='body2'>{recipient.phone}</Typography>
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={recipient.status.charAt(0).toUpperCase() + recipient.status.slice(1)}
                              size='small'
                              variant='tonal'
                              color={
                                recipient.status === 'delivered'
                                  ? 'success'
                                  : recipient.status === 'failed'
                                    ? 'error'
                                    : recipient.status === 'sent' || recipient.status === 'submitted'
                                      ? 'info'
                                      : recipient.status === 'queued'
                                        ? 'warning'
                                        : 'default'
                              }
                            />
                          </TableCell>
                          <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                            <Typography variant='body2'>{recipient.network || '--'}</Typography>
                          </TableCell>
                          <TableCell align='right' sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                            <Typography variant='body2'>{recipient.credits || '--'}</Typography>
                          </TableCell>
                          <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                            <Typography variant='caption'>
                              {recipient.submitted_at ? formatDateTime(recipient.submitted_at) : '–'}
                            </Typography>
                          </TableCell>
                          <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                            <Typography variant='caption'>
                              {recipient.delivered_at ? formatDateTime(recipient.delivered_at) : '–'}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant='caption' color='error'>
                              {recipient.error_reason || '--'}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Test Send Dialog */}
      <Dialog open={testDialogOpen} onClose={() => setTestDialogOpen(false)} maxWidth='sm' fullWidth>
        <DialogTitle>Send test SMS</DialogTitle>
        <DialogContent>
          <Typography variant='body2' color='text.secondary' className='mb-4'>
            Send a test message to a single phone number to preview before sending to all contacts.
          </Typography>
          <TextField
            fullWidth
            label='Phone number'
            placeholder='e.g. 9779812345678'
            value={testPhone}
            onChange={e => setTestPhone(e.target.value)}
            helperText='Enter phone number with country code (no + prefix)'
            className='mt-2'
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTestDialogOpen(false)}>Cancel</Button>
          <Button
            variant='contained'
            onClick={handleTestSend}
            disabled={testingSend}
            startIcon={testingSend ? <CircularProgress size={18} /> : <i className='tabler-send' />}
          >
            {testingSend ? 'Sending...' : 'Send test'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Send Campaign Dialog */}
      <Dialog open={sendDialogOpen} onClose={() => setSendDialogOpen(false)}>
        <DialogTitle>Send campaign</DialogTitle>
        <DialogContent>
          <Alert severity='warning' className='mb-3'>
            This will send SMS messages to all matching opted-in contacts. Credits will be deducted. This action cannot
            be undone.
          </Alert>
          <Typography>Are you sure you want to send the campaign &quot;{campaign.name}&quot;?</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSendDialogOpen(false)}>Cancel</Button>
          <Button
            variant='contained'
            onClick={handleSendCampaign}
            disabled={sending}
            startIcon={sending ? <CircularProgress size={18} /> : <i className='tabler-send' />}
          >
            {sending ? 'Starting...' : 'Confirm & send'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert onClose={() => setSnackbar({ ...snackbar, open: false })} severity={snackbar.severity} variant='filled'>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  )
}

export default SMSCampaignDetail
