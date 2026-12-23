'use client'

import { useState, useEffect } from 'react'

// MUI Imports
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogActions from '@mui/material/DialogActions'
import Link from '@mui/material/Link'
import CircularProgress from '@mui/material/CircularProgress'
import Alert from '@mui/material/Alert'

// Components
import DomainVerificationDialog from './DomainVerificationDialog'

// Services
import domainService from '@/services/domains'

// Types
import type { DomainRecord } from '@/types/email'

// Hook Imports
import { useMobileBreakpoint } from '@/hooks/useMobileBreakpoint'

interface Props {
  onSaveSuccess: (message: string) => void
  onSaveError: (message: string) => void

  /** Only the domains that emails come from, in plain words */
  sendingOnly?: boolean
}

const DomainsTab = ({ onSaveSuccess, onSaveError, sendingOnly }: Props) => {
  const [sendingDomains, setSendingDomains] = useState<DomainRecord[]>([])
  const [siteDomains, setSiteDomains] = useState<DomainRecord[]>([])
  const [loading, setLoading] = useState(true)

  const [addSendingOpen, setAddSendingOpen] = useState(false)
  const [addSiteOpen, setAddSiteOpen] = useState(false)
  const [newDomain, setNewDomain] = useState('')
  const [newFromEmail, setNewFromEmail] = useState('')
  const [newFromName, setNewFromName] = useState('')
  const [saving, setSaving] = useState(false)
  const [verifyDomain, setVerifyDomain] = useState<DomainRecord | null>(null)

  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; domain: DomainRecord | null }>({
    open: false,
    domain: null
  })

  const isMobile = useMobileBreakpoint()

  const fetchDomains = async () => {
    try {
      setLoading(true)

      const response = await domainService.list()
      const all = response.data || []

      setSendingDomains(all.filter(d => d.type === 'sending'))
      setSiteDomains(all.filter(d => d.type === 'site'))
    } catch (err) {
      console.error('Failed to fetch domains:', err)
      onSaveError('Failed to load domains')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDomains()
    // fetchDomains is redefined every render; depending on it would loop. Fetch once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const isValidDomain = (d: string) => /^([a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/.test(d)

  const extractDomain = (input: string): string => {
    const trimmed = input.trim().toLowerCase()

    if (trimmed.includes('@')) {
      return trimmed.split('@')[1] || ''
    }

    return trimmed
  }

  const handleAddSendingDomain = async () => {
    if (!newDomain.trim()) return

    const domainName = extractDomain(newDomain)

    if (!domainName || !isValidDomain(domainName)) {
      onSaveError('Please enter a valid domain or email (e.g. yourdomain.com or info@yourdomain.com)')

      return
    }

    try {
      setSaving(true)
      const fromEmail = newFromEmail.trim() || `no-reply@${domainName}`
      const response = await domainService.create(domainName, 'sending', fromEmail, newFromName.trim())

      setNewDomain('')
      setNewFromEmail('')
      setNewFromName('')
      setAddSendingOpen(false)

      setSendingDomains(prev => [...prev, response.data])
      setVerifyDomain(response.data)
    } catch (err: any) {
      onSaveError(err?.response?.data?.message || 'Failed to add domain')
    } finally {
      setSaving(false)
    }
  }

  const handleAddSiteDomain = async () => {
    if (!newDomain.trim()) return

    const domainName = newDomain.trim().toLowerCase()

    if (!isValidDomain(domainName)) {
      onSaveError('Please enter a valid domain name (e.g. www.yourdomain.com)')

      return
    }

    try {
      setSaving(true)
      const response = await domainService.create(domainName, 'site')

      setNewDomain('')
      setAddSiteOpen(false)
      setSiteDomains(prev => [...prev, response.data])
      setVerifyDomain(response.data)
    } catch (err: any) {
      onSaveError(err?.response?.data?.message || 'Failed to add domain')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteDomain = async () => {
    if (!deleteConfirm.domain) return

    try {
      await domainService.delete(deleteConfirm.domain.id)

      if (deleteConfirm.domain.type === 'sending') {
        setSendingDomains(prev => prev.filter(d => d.id !== deleteConfirm.domain!.id))
      } else {
        setSiteDomains(prev => prev.filter(d => d.id !== deleteConfirm.domain!.id))
      }

      setDeleteConfirm({ open: false, domain: null })
      onSaveSuccess('Domain removed')
    } catch (err: any) {
      onSaveError(err?.response?.data?.message || 'Failed to remove domain')
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'verified':
        return 'success'
      case 'pending':
        return 'warning'
      case 'failed':
        return 'error'
      default:
        return 'default'
    }
  }

  if (loading) {
    return (
      <div className='flex items-center justify-center min-h-[200px]'>
        <CircularProgress />
      </div>
    )
  }

  return (
    <div className='flex flex-col gap-6'>
      {/* Sending Domains */}
      <Card>
        <CardContent sx={{ p: { xs: 4, sm: 6 } }}>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 2 }}>
            <Typography variant='h5' fontWeight={700}>
              Sending domains
            </Typography>
            <Button
              variant='contained'
              startIcon={<i className='tabler-plus' />}
              onClick={() => {
                setNewDomain('')
                setNewFromEmail('')
                setNewFromName('')
                setAddSendingOpen(true)
              }}
              disabled={saving}
            >
              Add domain
            </Button>
          </Box>

          {sendingOnly ? (
            <Typography color='text.secondary' sx={{ mb: 3 }}>
              Your emails come from your own domain, such as hello@yourshop.com. Add it here, then copy the records we
              show you to the company where you bought the domain. You can send as soon as they are checked.
            </Typography>
          ) : (
            <>
              <Typography variant='body2' color='text.secondary' sx={{ mb: 2 }}>
                Manage your sending domains. Each domain gets automatic DKIM authentication via SendGrid and
                auto-verification.{' '}
                <Link href='#' underline='hover' color='primary'>
                  Learn more
                </Link>
                .
              </Typography>

              <Alert severity='info' sx={{ mb: 3 }} icon={<i className='tabler-mail-forward text-[20px]' />}>
                Domains are authenticated via <strong>SendGrid</strong> for optimal email deliverability. CNAME records
                are used for DKIM signing (not TXT records).
              </Alert>
            </>
          )}

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Domain</TableCell>
                  <TableCell>Sender email</TableCell>
                  <TableCell>Status</TableCell>
                  {sendingDomains.length > 0 && <TableCell align='right'>Actions</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {sendingDomains.length > 0 ? (
                  sendingDomains.map(domain => (
                    <TableRow key={domain.id} hover>
                      <TableCell>
                        <Typography fontWeight={500}>{domain.domain}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant='body2' color='text.secondary'>
                          {domain.from_email || `no-reply@${domain.domain}`}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <div className='flex items-center gap-1'>
                          <Chip
                            label={domain.status.charAt(0).toUpperCase() + domain.status.slice(1)}
                            color={getStatusColor(domain.status) as any}
                            size='small'
                            variant='tonal'
                          />
                          {(domain.sendgrid_domain_id ?? 0) > 0 && (
                            <Chip label='SendGrid' size='small' variant='outlined' color='info' />
                          )}
                        </div>
                      </TableCell>
                      <TableCell align='right'>
                        <div className='flex items-center justify-end gap-1'>
                          {domain.status !== 'verified' && (
                            <Tooltip title='Setup DNS records'>
                              <IconButton
                                size='small'
                                aria-label='Setup DNS records'
                                onClick={() => setVerifyDomain(domain)}
                              >
                                <i className='tabler-settings text-[18px]' />
                              </IconButton>
                            </Tooltip>
                          )}
                          {domain.status === 'verified' && (
                            <Tooltip title='Re-verify'>
                              <IconButton size='small' aria-label='Re-verify' onClick={() => setVerifyDomain(domain)}>
                                <i className='tabler-refresh text-[18px]' />
                              </IconButton>
                            </Tooltip>
                          )}
                          <Tooltip title='Remove'>
                            <IconButton
                              size='small'
                              aria-label='Remove domain'
                              onClick={() => setDeleteConfirm({ open: true, domain })}
                            >
                              <i className='tabler-trash text-[18px]' />
                            </IconButton>
                          </Tooltip>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4}>
                      <Typography color='text.secondary'>
                        No sending domains. Add one to start sending emails.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      {/* Sites */}
      {!sendingOnly && (
        <Card>
          <CardContent sx={{ p: { xs: 4, sm: 6 } }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                px: 3,
                py: 2,
                mb: 4
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <i className='tabler-star text-[20px]' style={{ opacity: 0.6 }} />
                <Typography variant='body2' color='text.secondary'>
                  Custom domains are included in Paid plans.
                </Typography>
              </Box>
              <Button variant='outlined' size='small'>
                Upgrade
              </Button>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 2 }}>
              <Typography variant='h5' fontWeight={700}>
                Sites
              </Typography>
              <Button
                variant='contained'
                startIcon={<i className='tabler-plus' />}
                onClick={() => {
                  setNewDomain('')
                  setAddSiteOpen(true)
                }}
                disabled={saving}
              >
                Add domain
              </Button>
            </Box>

            <Typography variant='body2' color='text.secondary' sx={{ mb: 4 }}>
              Create websites or landing pages using your own domain. Learn{' '}
              <Link href='#' underline='hover' color='primary'>
                how to add custom domains
              </Link>
              .
            </Typography>

            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Domain</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        SSL
                        <Tooltip title='SSL certificates are automatically provisioned for verified domains'>
                          <i className='tabler-help-circle text-[16px]' style={{ opacity: 0.5, cursor: 'help' }} />
                        </Tooltip>
                      </Box>
                    </TableCell>
                    <TableCell>Site</TableCell>
                    {siteDomains.length > 0 && <TableCell align='right'>Actions</TableCell>}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {siteDomains.length > 0 ? (
                    siteDomains.map(domain => (
                      <TableRow key={domain.id} hover>
                        <TableCell>
                          <Typography fontWeight={500}>{domain.domain}</Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={domain.status.charAt(0).toUpperCase() + domain.status.slice(1)}
                            color={getStatusColor(domain.status) as any}
                            size='small'
                            variant='tonal'
                          />
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={domain.ssl ? 'Active' : 'Inactive'}
                            color={domain.ssl ? 'success' : 'default'}
                            size='small'
                            variant='tonal'
                          />
                        </TableCell>
                        <TableCell>
                          <Typography variant='body2' color='text.secondary'>
                            {domain.site || '-'}
                          </Typography>
                        </TableCell>
                        <TableCell align='right'>
                          <div className='flex items-center justify-end gap-1'>
                            {domain.status !== 'verified' && (
                              <Tooltip title='Verify DNS records'>
                                <IconButton
                                  size='small'
                                  aria-label='Verify DNS records'
                                  onClick={() => setVerifyDomain(domain)}
                                >
                                  <i className='tabler-settings text-[18px]' />
                                </IconButton>
                              </Tooltip>
                            )}
                            <Tooltip title='Remove'>
                              <IconButton
                                size='small'
                                aria-label='Remove domain'
                                onClick={() => setDeleteConfirm({ open: true, domain })}
                              >
                                <i className='tabler-trash text-[18px]' />
                              </IconButton>
                            </Tooltip>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={4}>
                        <Typography color='text.secondary'>No custom domains.</Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      )}

      {/* Add Sending Domain Dialog */}
      <Dialog
        open={addSendingOpen}
        onClose={() => setAddSendingOpen(false)}
        maxWidth='sm'
        fullWidth
        fullScreen={isMobile}
      >
        <DialogTitle>Add sending domain</DialogTitle>
        <DialogContent>
          <Typography variant='body2' color='text.secondary' sx={{ mb: 2 }}>
            Enter the domain or email address you want to authenticate for sending emails. DKIM will be set up
            automatically via SendGrid, and you will need to add DNS records to verify ownership.
          </Typography>
          <div className='flex flex-col gap-4 mt-2'>
            <TextField
              fullWidth
              label='Domain or email *'
              value={newDomain}
              onChange={e => setNewDomain(e.target.value)}
              placeholder='e.g. info@yourdomain.com or yourdomain.com'
              autoFocus
              onKeyDown={e => e.key === 'Enter' && handleAddSendingDomain()}
            />
            <TextField
              fullWidth
              label='Sender email (From address)'
              value={newFromEmail}
              onChange={e => setNewFromEmail(e.target.value)}
              placeholder='e.g. no-reply@yourdomain.com'
              helperText='Default: no-reply@yourdomain.com'
            />
            <TextField
              fullWidth
              label='Sender name (From name)'
              value={newFromName}
              onChange={e => setNewFromName(e.target.value)}
              placeholder='e.g. Your Company Name'
              helperText='The name recipients will see in their inbox'
            />
          </div>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddSendingOpen(false)} color='secondary'>
            Cancel
          </Button>
          <Button onClick={handleAddSendingDomain} variant='contained' disabled={!newDomain.trim() || saving}>
            {saving ? 'Adding...' : 'Add domain'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add Site Domain Dialog */}
      <Dialog open={addSiteOpen} onClose={() => setAddSiteOpen(false)} maxWidth='sm' fullWidth fullScreen={isMobile}>
        <DialogTitle>Add custom domain</DialogTitle>
        <DialogContent>
          <Typography variant='body2' color='text.secondary' sx={{ mb: 2 }}>
            Enter the custom domain for your website or landing page.
          </Typography>
          <TextField
            fullWidth
            label='Domain'
            value={newDomain}
            onChange={e => setNewDomain(e.target.value)}
            placeholder='e.g. www.yourdomain.com'
            autoFocus
            sx={{ mt: 1 }}
            onKeyDown={e => e.key === 'Enter' && handleAddSiteDomain()}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddSiteOpen(false)} color='secondary'>
            Cancel
          </Button>
          <Button onClick={handleAddSiteDomain} variant='contained' disabled={!newDomain.trim() || saving}>
            {saving ? 'Adding...' : 'Add domain'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Domain Confirmation */}
      <Dialog
        open={deleteConfirm.open}
        onClose={() => setDeleteConfirm({ open: false, domain: null })}
        fullScreen={isMobile}
      >
        <DialogTitle>Remove domain</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to remove <strong>{deleteConfirm.domain?.domain}</strong>? This will also remove its
            DKIM keys and SendGrid authentication. This action cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirm({ open: false, domain: null })}>Cancel</Button>
          <Button onClick={handleDeleteDomain} color='error' variant='contained'>
            Remove
          </Button>
        </DialogActions>
      </Dialog>

      {/* Domain Verification Wizard */}
      <DomainVerificationDialog
        open={!!verifyDomain}
        onClose={() => setVerifyDomain(null)}
        domainRecord={verifyDomain}
        onVerificationComplete={(domainId, status) => {
          setSendingDomains(prev => prev.map(d => (d.id === domainId ? { ...d, status } : d)))
          setSiteDomains(prev => prev.map(d => (d.id === domainId ? { ...d, status } : d)))

          if (status === 'verified') {
            onSaveSuccess('Domain verified successfully!')
          }
        }}
      />
    </div>
  )
}

export default DomainsTab
