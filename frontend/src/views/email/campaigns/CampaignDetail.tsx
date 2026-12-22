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
import Chip from '@mui/material/Chip'
import Button from '@mui/material/Button'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableRow from '@mui/material/TableRow'
import CircularProgress from '@mui/material/CircularProgress'
import Snackbar from '@mui/material/Snackbar'
import Alert from '@mui/material/Alert'

// Component Imports
import MeterList from '@components/dashboard/MeterList'
import PageHeader from '@components/dashboard/PageHeader'
import Panel from '@components/dashboard/Panel'
import StatStrip from '@components/dashboard/StatStrip'
import StatusChip from '@components/dashboard/StatusChip'

// Util Imports
import { formatCount, formatDateTime, formatDay } from '@components/dashboard/format'

// Service Imports
import campaignService from '@/services/campaigns'

// Type Imports
import type { Campaign } from '@/types/email'

interface CampaignDetailProps {
  id: string
}

const CampaignDetail = ({ id }: CampaignDetailProps) => {
  const router = useRouter()
  const { lang } = useParams()
  const locale = (lang as string) || 'en'

  const [campaign, setCampaign] = useState<Campaign | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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
        const response = await campaignService.getById(Number(id))

        setCampaign(response.data)
      } catch {
        setError('Failed to load campaign details')
        console.error('Failed to fetch campaign')
      } finally {
        setLoading(false)
      }
    }

    fetchCampaign()
  }, [id])

  // All hooks must be called before any early returns (React Rules of Hooks)
  const openRate = useMemo(() => {
    if (!campaign || campaign.sent <= 0) return '0.0'

    return ((campaign.views / campaign.sent) * 100).toFixed(1)
  }, [campaign])

  const clickRate = useMemo(() => {
    if (!campaign || campaign.sent <= 0) return '0.0'

    return ((campaign.clicks / campaign.sent) * 100).toFixed(1)
  }, [campaign])

  const bounceRate = useMemo(() => {
    if (!campaign || campaign.sent <= 0) return '0.0'

    return ((campaign.bounces / campaign.sent) * 100).toFixed(1)
  }, [campaign])

  // Duplicate campaign
  const handleDuplicate = async () => {
    if (!campaign) return

    try {
      const result = await campaignService.create({
        name: `${campaign.name} (copy)`,
        subject: campaign.subject,
        from_email: campaign.from_email,
        type: campaign.type,
        content_type: campaign.content_type,
        body: campaign.body,
        altbody: campaign.altbody,
        lists: campaign.lists?.map(l => l.id) || [],
        tags: campaign.tags
      })

      setSnackbar({ open: true, message: 'Campaign duplicated successfully', severity: 'success' })
      router.push(`/${locale}/campaigns/${result.data.id}`)
    } catch {
      setSnackbar({ open: true, message: 'Failed to duplicate campaign', severity: 'error' })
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
          <Button variant='outlined' onClick={() => router.push(`/${locale}/campaigns/list`)}>
            Back to campaigns
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <Grid container spacing={6}>
        <Grid size={{ xs: 12 }}>
          <PageHeader
            channel='email'
            title={campaign.name}
            status={<StatusChip status={campaign.status} />}
            back={{ label: 'Campaigns', href: `/${locale}/campaigns/list` }}
            description={
              <>
                <Typography color='text.secondary'>Subject: {campaign.subject}</Typography>
                {campaign.started_at && (
                  <Typography variant='body2' color='text.secondary'>
                    Sent on {formatDateTime(campaign.started_at)}
                  </Typography>
                )}
              </>
            }
            actions={
              <Button variant='outlined' color='secondary' onClick={handleDuplicate}>
                Duplicate
              </Button>
            }
          />
        </Grid>

        <Grid size={{ xs: 12 }}>
          <StatStrip
            stats={[
              { label: 'Emails sent', value: formatCount(campaign.sent) },
              { label: 'Opened', value: `${openRate}%`, hint: `${formatCount(campaign.views)} opens` },
              { label: 'Clicked', value: `${clickRate}%`, hint: `${formatCount(campaign.clicks)} clicks` },
              { label: 'Bounced', value: `${bounceRate}%`, hint: `${formatCount(campaign.bounces)} bounces` }
            ]}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 7 }}>
          <Panel title='Results'>
            <MeterList
              meters={[
                {
                  label: 'Delivered',
                  value: Math.max(0, campaign.sent - campaign.bounces),
                  of: campaign.sent,
                  tone: 'good'
                },
                { label: 'Opens', value: campaign.views, of: campaign.sent },
                { label: 'Clicks', value: campaign.clicks, of: campaign.sent },
                { label: 'Bounced', value: campaign.bounces, of: campaign.sent, tone: 'bad' }
              ]}
            />
          </Panel>
        </Grid>

        <Grid size={{ xs: 12, md: 5 }}>
          <Card>
            <CardHeader title='Campaign details' />
            <CardContent>
              <Table>
                <TableBody>
                  <TableRow>
                    <TableCell className='font-medium'>From</TableCell>
                    <TableCell>{campaign.from_email}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className='font-medium'>Type</TableCell>
                    <TableCell>
                      <Chip label={campaign.type} size='small' />
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className='font-medium'>Lists</TableCell>
                    <TableCell>
                      <div className='flex gap-1 flex-wrap'>
                        {campaign.lists && campaign.lists.length > 0 ? (
                          campaign.lists.map(list => (
                            <Chip key={list.id} label={list.name} size='small' variant='outlined' />
                          ))
                        ) : (
                          <Typography variant='body2' color='text.secondary'>
                            No lists
                          </Typography>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className='font-medium'>Created</TableCell>
                    <TableCell>{formatDay(campaign.created_at)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className='font-medium'>Content type</TableCell>
                    <TableCell>
                      <Chip label={campaign.content_type} size='small' variant='outlined' />
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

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

export default CampaignDetail
