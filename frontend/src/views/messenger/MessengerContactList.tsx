'use client'

// React Imports
import { useState, useEffect, useCallback, useRef } from 'react'

// Next Imports
import { useRouter, useParams } from 'next/navigation'

// MUI Imports
import Card from '@mui/material/Card'
import CardHeader from '@mui/material/CardHeader'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TablePagination from '@mui/material/TablePagination'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import CircularProgress from '@mui/material/CircularProgress'
import Box from '@mui/material/Box'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Snackbar from '@mui/material/Snackbar'
import Alert from '@mui/material/Alert'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import InputAdornment from '@mui/material/InputAdornment'
import Grid from '@mui/material/Grid'
import Checkbox from '@mui/material/Checkbox'
import Avatar from '@mui/material/Avatar'
import Collapse from '@mui/material/Collapse'
import Stepper from '@mui/material/Stepper'
import Step from '@mui/material/Step'
import StepLabel from '@mui/material/StepLabel'
import StepContent from '@mui/material/StepContent'

// Component Imports
import Divider from '@mui/material/Divider'

import PageHeader from '@components/dashboard/PageHeader'

// Util Imports
import { formatDay } from '@components/dashboard/format'

// Service Imports
import messengerService from '@/services/messenger'

// Type Imports
import type { MessengerContact, MessengerContactGroup } from '@/types/messenger'

const MessengerContactList = () => {
  const router = useRouter()
  const { lang } = useParams()
  const locale = (lang as string) || 'en'

  // State
  const [contacts, setContacts] = useState<MessengerContact[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(25)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [globalFilter, setGlobalFilter] = useState('')
  const [optedInFilter, setOptedInFilter] = useState<string>('')
  const [tagFilter, setTagFilter] = useState<string>('')
  const [availableTags, setAvailableTags] = useState<{ tag: string; count: number }[]>([])

  // Selected contacts for bulk actions
  const [selectedIds, setSelectedIds] = useState<number[]>([])

  // Dialog state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [editingContact, setEditingContact] = useState<MessengerContact | null>(null)
  const [newContact, setNewContact] = useState({ psid: '', name: '', email: '' })
  const [addingContact, setAddingContact] = useState(false)
  const [availableGroups, setAvailableGroups] = useState<MessengerContactGroup[]>([])
  const [selectedGroupIds, setSelectedGroupIds] = useState<number[]>([])
  const [savingEdit, setSavingEdit] = useState(false)

  // Bulk delete
  const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = useState(false)
  const [bulkDeleting, setBulkDeleting] = useState(false)

  // Action menu
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const [menuContactId, setMenuContactId] = useState<number | null>(null)
  const [menuContact, setMenuContact] = useState<MessengerContact | null>(null)

  // Edit group selection
  const [editGroupIds, setEditGroupIds] = useState<number[]>([])

  // QR code & settings
  const [qrCodeUrl, setQrCodeUrl] = useState('')
  const [optInKeyword, setOptInKeyword] = useState('')
  const [uploadingQR, setUploadingQR] = useState(false)
  const [generatingQR, setGeneratingQR] = useState(false)
  const qrFileRef = useRef<HTMLInputElement>(null)
  const [showGuide, setShowGuide] = useState(true)
  const [pageName, setPageName] = useState('')
  const [pageId, setPageId] = useState('')

  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success'
  })

  // Fetch settings for QR code display
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await messengerService.getSettings()

        if (response.data?.settings) {
          setQrCodeUrl(response.data.settings.qr_code_url || '')
          setOptInKeyword(response.data.settings.opt_in_keyword || '')
          setPageName((response.data as any).page_name || (response.data.settings as any).page_name || '')
          setPageId(response.data.settings.page_id || '')
        }
      } catch {
        // Silently fail
      }
    }

    fetchSettings()
  }, [])

  // QR upload handler
  const handleQRUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]

    if (!file) return

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setSnackbar({ open: true, message: 'Only PNG, JPEG, and WebP images are allowed', severity: 'error' })

      return
    }

    setUploadingQR(true)

    try {
      const formData = new FormData()

      formData.append('file', file)

      const response = await messengerService.uploadQR(formData)

      if (response.data?.url) {
        setQrCodeUrl(response.data.url)
        setSnackbar({ open: true, message: 'QR code uploaded', severity: 'success' })
      }
    } catch {
      setSnackbar({ open: true, message: 'Failed to upload QR code', severity: 'error' })
    } finally {
      setUploadingQR(false)

      if (qrFileRef.current) qrFileRef.current.value = ''
    }
  }

  const handleDeleteQR = async () => {
    try {
      await messengerService.deleteQR()
      setQrCodeUrl('')
      setSnackbar({ open: true, message: 'QR code removed', severity: 'success' })
    } catch {
      setSnackbar({ open: true, message: 'Failed to remove QR code', severity: 'error' })
    }
  }

  // Generate QR code from m.me link
  const handleGenerateQR = async () => {
    if (!pageId) {
      setSnackbar({ open: true, message: 'Page ID not configured. Go to Messenger Settings first.', severity: 'error' })

      return
    }

    setGeneratingQR(true)

    try {
      // Build m.me deep link — opens Messenger conversation with the page
      const mmeUrl = optInKeyword
        ? `https://m.me/${pageId}?ref=${encodeURIComponent(optInKeyword)}`
        : `https://m.me/${pageId}`

      // Fetch QR code image from API
      const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=512x512&format=png&data=${encodeURIComponent(mmeUrl)}`
      const response = await fetch(qrApiUrl)
      const blob = await response.blob()

      // Upload to Bunny CDN via our existing endpoint
      const formData = new FormData()

      formData.append('file', blob, 'messenger-qr.png')

      const uploadResponse = await messengerService.uploadQR(formData)

      if (uploadResponse.data?.url) {
        setQrCodeUrl(uploadResponse.data.url)
        setSnackbar({ open: true, message: 'QR code generated and saved!', severity: 'success' })
      }
    } catch {
      setSnackbar({ open: true, message: 'Failed to generate QR code', severity: 'error' })
    } finally {
      setGeneratingQR(false)
    }
  }

  // Download QR code
  const handleDownloadQR = async () => {
    if (!qrCodeUrl) return

    try {
      const response = await fetch(qrCodeUrl)
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')

      a.href = url
      a.download = 'messenger-qr-code.png'
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch {
      setSnackbar({ open: true, message: 'Failed to download QR code', severity: 'error' })
    }
  }

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      setGlobalFilter(searchTerm)
      setPage(0)
    }, 300)

    return () => clearTimeout(timer)
  }, [searchTerm])

  // Fetch tags
  useEffect(() => {
    const fetchTags = async () => {
      try {
        const response = await messengerService.getContactTags()

        setAvailableTags(response.data || [])
      } catch {
        // Silently fail
      }
    }

    fetchTags()
  }, [])

  // Fetch groups
  useEffect(() => {
    const fetchGroups = async () => {
      try {
        const response = await messengerService.getGroups()

        setAvailableGroups(response.data || [])
      } catch {
        // Silently fail
      }
    }

    fetchGroups()
  }, [])

  // Fetch contacts
  const fetchContacts = useCallback(async () => {
    setLoading(true)

    try {
      const response = await messengerService.getContacts({
        page: page + 1,
        per_page: rowsPerPage,
        query: globalFilter || undefined,
        opted_in: optedInFilter || undefined,
        tag: tagFilter || undefined
      })

      setContacts(response.data?.results || [])
      setTotalCount(response.data?.total || 0)
    } catch {
      setSnackbar({ open: true, message: 'Failed to fetch contacts', severity: 'error' })
    } finally {
      setLoading(false)
    }
  }, [page, rowsPerPage, globalFilter, optedInFilter, tagFilter])

  useEffect(() => {
    fetchContacts()
  }, [fetchContacts])

  // Delete contact
  const handleDelete = async () => {
    if (!deletingId) return

    try {
      await messengerService.deleteContact(deletingId)
      setSnackbar({ open: true, message: 'Contact deleted', severity: 'success' })
      setDeleteDialogOpen(false)
      setDeletingId(null)
      fetchContacts()
    } catch {
      setSnackbar({ open: true, message: 'Failed to delete contact', severity: 'error' })
    }
  }

  // Bulk delete
  const handleBulkDelete = async () => {
    setBulkDeleting(true)

    try {
      let deleted = 0

      for (const id of selectedIds) {
        try {
          await messengerService.deleteContact(id)
          deleted++
        } catch {
          // Continue with others
        }
      }

      setSnackbar({ open: true, message: `${deleted} contacts deleted`, severity: 'success' })
      setBulkDeleteDialogOpen(false)
      setSelectedIds([])
      fetchContacts()
    } catch {
      setSnackbar({ open: true, message: 'Failed to delete contacts', severity: 'error' })
    } finally {
      setBulkDeleting(false)
    }
  }

  // Add contact
  const handleAddContact = async () => {
    if (!newContact.psid) {
      setSnackbar({ open: true, message: 'PSID is required', severity: 'error' })

      return
    }

    setAddingContact(true)

    try {
      await messengerService.createContact({
        psid: newContact.psid,
        name: newContact.name,
        email: newContact.email,
        group_ids: selectedGroupIds.length > 0 ? selectedGroupIds : undefined
      })

      setSnackbar({ open: true, message: 'Contact added', severity: 'success' })
      setAddDialogOpen(false)
      setNewContact({ psid: '', name: '', email: '' })
      setSelectedGroupIds([])
      fetchContacts()
    } catch {
      setSnackbar({ open: true, message: 'Failed to add contact', severity: 'error' })
    } finally {
      setAddingContact(false)
    }
  }

  // Open edit dialog
  const openEditDialog = (contact: MessengerContact) => {
    setEditingContact({ ...contact })
    setEditGroupIds([])
    setEditDialogOpen(true)
  }

  // Edit contact
  const handleEditContact = async () => {
    if (!editingContact) return

    setSavingEdit(true)

    try {
      await messengerService.updateContact(editingContact.id, {
        psid: editingContact.psid,
        name: editingContact.name,
        email: editingContact.email,
        group_ids: editGroupIds
      })

      setSnackbar({ open: true, message: 'Contact updated', severity: 'success' })
      setEditDialogOpen(false)
      setEditingContact(null)
      setEditGroupIds([])
      fetchContacts()
    } catch {
      setSnackbar({ open: true, message: 'Failed to update contact', severity: 'error' })
    } finally {
      setSavingEdit(false)
    }
  }

  // Export contacts
  const handleExport = async () => {
    try {
      const blob = await messengerService.exportContacts()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')

      a.href = url
      a.download = 'messenger_contacts.csv'
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      setSnackbar({ open: true, message: 'Contacts exported', severity: 'success' })
    } catch {
      setSnackbar({ open: true, message: 'Failed to export contacts', severity: 'error' })
    }
  }

  // Select all visible
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(contacts.map(c => c.id))
    } else {
      setSelectedIds([])
    }
  }

  const handleSelectOne = (id: number, checked: boolean) => {
    if (checked) {
      setSelectedIds(prev => [...prev, id])
    } else {
      setSelectedIds(prev => prev.filter(i => i !== id))
    }
  }

  return (
    <>
      <div className='mbe-6'>
        <PageHeader
          channel='messenger'
          title='Messenger contacts'
          description={`${totalCount.toLocaleString('en-US')} in total`}
        />
      </div>

      {/* How to Subscribe Guide */}
      <Card className='mb-6'>
        <CardHeader
          title='How people subscribe'
          subheader='Share these steps with your audience to grow your Messenger subscriber list'
          action={
            <Button
              size='small'
              variant='text'
              onClick={() => setShowGuide(!showGuide)}
              startIcon={<i className={showGuide ? 'tabler-chevron-up' : 'tabler-chevron-down'} />}
            >
              {showGuide ? 'Hide' : 'Show'}
            </Button>
          }
        />
        <Collapse in={showGuide}>
          <CardContent>
            <Grid container spacing={6}>
              {/* Left: Step-by-step Guide */}
              <Grid size={{ xs: 12, md: 7 }}>
                <Typography variant='subtitle1' className='font-semibold mb-4'>
                  Subscription steps
                </Typography>
                <Stepper orientation='vertical' activeStep={-1}>
                  <Step active expanded>
                    <StepLabel>
                      <Typography className='font-medium'>Open Facebook Messenger</Typography>
                    </StepLabel>
                    <StepContent>
                      <Typography variant='body2' color='text.secondary'>
                        Open the Messenger app on your phone or go to{' '}
                        <a
                          href='https://www.messenger.com'
                          target='_blank'
                          rel='noopener noreferrer'
                          className='text-primary'
                          style={{ color: 'var(--mui-palette-primary-main)' }}
                        >
                          messenger.com
                        </a>{' '}
                        on desktop. You can also use the chat feature within the{' '}
                        <a
                          href='https://www.facebook.com'
                          target='_blank'
                          rel='noopener noreferrer'
                          className='text-primary'
                          style={{ color: 'var(--mui-palette-primary-main)' }}
                        >
                          Facebook app
                        </a>
                        .
                      </Typography>
                    </StepContent>
                  </Step>
                  <Step active expanded>
                    <StepLabel>
                      <Typography className='font-medium'>Find the Facebook Page</Typography>
                    </StepLabel>
                    <StepContent>
                      <Typography variant='body2' color='text.secondary'>
                        {pageName ? (
                          <>
                            Search for <strong>{pageName}</strong> on Facebook, or scan the QR code shown here. You can
                            also click the &ldquo;Message&rdquo; button on the page.
                          </>
                        ) : (
                          <>Search for our Facebook Page on Messenger, or scan the QR code shown here.</>
                        )}
                      </Typography>
                      {pageName && (
                        <Box className='mt-2'>
                          <Chip
                            label={pageName}
                            color='primary'
                            size='small'
                            variant='outlined'
                            icon={<i className='tabler-brand-facebook text-[16px]' />}
                          />
                        </Box>
                      )}
                    </StepContent>
                  </Step>
                  <Step active expanded>
                    <StepLabel>
                      <Typography className='font-medium'>Send the opt-in keyword</Typography>
                    </StepLabel>
                    <StepContent>
                      <Typography variant='body2' color='text.secondary'>
                        {optInKeyword ? (
                          <>Send the following keyword to subscribe to marketing messages:</>
                        ) : (
                          <>
                            Send any message to start a conversation. You&apos;ll be automatically added as a
                            subscriber.
                          </>
                        )}
                      </Typography>
                      {optInKeyword && (
                        <>
                          <Box
                            className='mt-2 p-2 rounded'
                            sx={{ bgcolor: 'action.hover', fontFamily: 'monospace', fontSize: 14 }}
                          >
                            {optInKeyword}
                          </Box>
                          <Typography variant='caption' color='text.secondary' className='mt-1 block'>
                            The keyword must match exactly (case-insensitive). Without the correct keyword, you
                            won&apos;t be subscribed to marketing messages.
                          </Typography>
                        </>
                      )}
                    </StepContent>
                  </Step>
                  <Step active expanded>
                    <StepLabel>
                      <Typography className='font-medium'>Receive confirmation</Typography>
                    </StepLabel>
                    <StepContent>
                      <Typography variant='body2' color='text.secondary'>
                        You&apos;ll receive a confirmation message from the page. Your PSID (Page-Scoped User ID) is
                        automatically captured and you&apos;re added to the contact list.
                      </Typography>
                    </StepContent>
                  </Step>
                  <Step active expanded>
                    <StepLabel>
                      <Typography className='font-medium'>Done! You&apos;re Subscribed</Typography>
                    </StepLabel>
                    <StepContent>
                      <Typography variant='body2' color='text.secondary'>
                        You&apos;ll now receive campaign messages via Messenger. To unsubscribe, send{' '}
                        <strong>STOP</strong> or block the page on Messenger.
                      </Typography>
                    </StepContent>
                  </Step>
                </Stepper>

                <Divider className='my-4' />

                <Alert severity='info' variant='outlined'>
                  <Typography variant='caption'>
                    <strong>Note:</strong> Facebook requires users to message your page first before you can send them
                    marketing messages. This is called the{' '}
                    <a
                      href='https://developers.facebook.com/docs/messenger-platform/policy/policy-overview/'
                      target='_blank'
                      rel='noopener noreferrer'
                      style={{ color: 'var(--mui-palette-primary-main)' }}
                    >
                      24-hour messaging window policy
                    </a>
                    . After 24 hours of inactivity, you can only send messages using{' '}
                    <a
                      href='https://developers.facebook.com/docs/messenger-platform/send-messages/message-tags/'
                      target='_blank'
                      rel='noopener noreferrer'
                      style={{ color: 'var(--mui-palette-primary-main)' }}
                    >
                      Message tags
                    </a>{' '}
                    or{' '}
                    <a
                      href='https://developers.facebook.com/docs/messenger-platform/send-messages/one-time-notification/'
                      target='_blank'
                      rel='noopener noreferrer'
                      style={{ color: 'var(--mui-palette-primary-main)' }}
                    >
                      One-Time Notifications
                    </a>
                    .
                  </Typography>
                </Alert>
              </Grid>

              {/* Right: QR Code Upload/Display */}
              <Grid size={{ xs: 12, md: 5 }}>
                <Typography variant='subtitle1' className='font-semibold mb-4'>
                  Messenger QR code
                </Typography>
                <Box
                  className='flex flex-col items-center gap-4 p-6 border-2 border-dashed rounded-lg'
                  sx={{ borderColor: 'divider', backgroundColor: 'action.hover' }}
                >
                  {qrCodeUrl ? (
                    <>
                      <Box
                        component='img'
                        src={qrCodeUrl}
                        alt='Messenger QR Code'
                        sx={{
                          maxWidth: 220,
                          maxHeight: 220,
                          width: '100%',
                          borderRadius: 2,
                          boxShadow: 2
                        }}
                      />
                      <Typography variant='body2' color='text.secondary' align='center'>
                        {pageName ? pageName : 'Scan to subscribe via Messenger'}
                      </Typography>
                      {pageId && (
                        <Typography
                          variant='caption'
                          color='text.secondary'
                          align='center'
                          sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}
                        >
                          m.me/{pageId}
                          {optInKeyword ? `?ref=${optInKeyword}` : ''}
                        </Typography>
                      )}
                      <Box className='flex gap-2 flex-wrap justify-center'>
                        <Button
                          size='small'
                          variant='contained'
                          startIcon={<i className='tabler-download' />}
                          onClick={handleDownloadQR}
                        >
                          Download
                        </Button>
                        <Button
                          size='small'
                          variant='outlined'
                          startIcon={generatingQR ? <CircularProgress size={16} /> : <i className='tabler-refresh' />}
                          onClick={handleGenerateQR}
                          disabled={generatingQR}
                        >
                          Regenerate
                        </Button>
                        <Button
                          size='small'
                          variant='outlined'
                          color='error'
                          startIcon={<i className='tabler-trash' />}
                          onClick={handleDeleteQR}
                        >
                          Remove
                        </Button>
                      </Box>
                    </>
                  ) : (
                    <>
                      <Box sx={{ fontSize: 48, color: 'text.secondary', opacity: 0.5 }}>
                        <i className='tabler-qrcode' />
                      </Box>
                      <Typography variant='body2' color='text.secondary' align='center'>
                        Generate a QR code that links to your Messenger page. When scanned, it opens a direct
                        conversation where customers can send the opt-in keyword to subscribe.
                      </Typography>
                      <Button
                        variant='contained'
                        size='small'
                        startIcon={generatingQR ? <CircularProgress size={16} /> : <i className='tabler-qrcode' />}
                        disabled={generatingQR || !pageId}
                        onClick={handleGenerateQR}
                      >
                        {generatingQR ? 'Generating...' : 'Generate QR code'}
                      </Button>
                      {!pageId && (
                        <Typography variant='caption' color='error'>
                          Configure your Page ID in Messenger Settings first.
                        </Typography>
                      )}
                      <Divider sx={{ width: '100%' }}>
                        <Typography variant='caption' color='text.secondary'>
                          or
                        </Typography>
                      </Divider>
                      <Button
                        variant='outlined'
                        size='small'
                        component='label'
                        startIcon={uploadingQR ? <CircularProgress size={16} /> : <i className='tabler-upload' />}
                        disabled={uploadingQR}
                      >
                        {uploadingQR ? 'Uploading...' : 'Upload custom QR'}
                        <input type='file' hidden accept='image/png,image/jpeg,image/webp' onChange={handleQRUpload} />
                      </Button>
                      <input
                        ref={qrFileRef}
                        type='file'
                        accept='image/png,image/jpeg,image/webp'
                        hidden
                        onChange={handleQRUpload}
                      />
                      <Typography variant='caption' color='text.secondary'>
                        PNG, JPEG, or WebP (max 5MB)
                      </Typography>
                    </>
                  )}
                </Box>

                {optInKeyword && (
                  <Alert severity='info' variant='outlined' className='mt-4'>
                    <Typography variant='body2'>
                      Opt-in Keyword: <strong>{optInKeyword}</strong>
                    </Typography>
                    <Typography variant='caption' color='text.secondary'>
                      Customers must send this keyword to subscribe to marketing messages.
                    </Typography>
                  </Alert>
                )}
              </Grid>
            </Grid>
          </CardContent>
        </Collapse>
      </Card>

      <Card>
        <CardHeader
          title='Contacts'
          action={
            <div className='flex gap-2 flex-wrap'>
              {selectedIds.length > 0 && (
                <Button
                  variant='outlined'
                  color='error'
                  size='small'
                  startIcon={<i className='tabler-trash' />}
                  onClick={() => setBulkDeleteDialogOpen(true)}
                >
                  Delete ({selectedIds.length})
                </Button>
              )}
              <Button
                variant='contained'
                size='small'
                startIcon={<i className='tabler-plus' />}
                onClick={() => setAddDialogOpen(true)}
              >
                Add contact
              </Button>
              <Button
                variant='outlined'
                size='small'
                startIcon={<i className='tabler-upload' />}
                onClick={() => router.push(`/${locale}/messenger/contacts/import`)}
              >
                Import CSV
              </Button>
              <Button
                variant='outlined'
                size='small'
                startIcon={<i className='tabler-download' />}
                onClick={handleExport}
              >
                Export CSV
              </Button>
            </div>
          }
        />
        <CardContent>
          {/* Filters */}
          <Grid container spacing={4} className='mb-4'>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                fullWidth
                size='small'
                placeholder='Search by PSID, name, or email...'
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position='start'>
                        <i className='tabler-search text-[18px]' />
                      </InputAdornment>
                    )
                  }
                }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <FormControl fullWidth size='small'>
                <InputLabel>Opt-in status</InputLabel>
                <Select
                  value={optedInFilter}
                  label='Opt-in status'
                  onChange={e => {
                    setOptedInFilter(e.target.value)
                    setPage(0)
                  }}
                >
                  <MenuItem value=''>All</MenuItem>
                  <MenuItem value='true'>Opted in</MenuItem>
                  <MenuItem value='false'>Opted out</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <FormControl fullWidth size='small'>
                <InputLabel>Tag</InputLabel>
                <Select
                  value={tagFilter}
                  label='Tag'
                  onChange={e => {
                    setTagFilter(e.target.value)
                    setPage(0)
                  }}
                >
                  <MenuItem value=''>All tags</MenuItem>
                  {availableTags.map(t => (
                    <MenuItem key={t.tag} value={t.tag}>
                      {t.tag} ({t.count})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </CardContent>

        {/* Table */}
        {loading ? (
          <CardContent>
            <Box display='flex' justifyContent='center' p={4}>
              <CircularProgress />
            </Box>
          </CardContent>
        ) : contacts.length === 0 ? (
          <CardContent>
            <Typography color='text.secondary' align='center' className='py-8'>
              {globalFilter || optedInFilter || tagFilter
                ? 'No contacts match your search'
                : 'No contacts yet. Add or import contacts to get started.'}
            </Typography>
          </CardContent>
        ) : (
          <>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell padding='checkbox'>
                      <Checkbox
                        slotProps={{ input: { 'aria-label': 'Select everyone on this page' } }}
                        checked={selectedIds.length === contacts.length && contacts.length > 0}
                        indeterminate={selectedIds.length > 0 && selectedIds.length < contacts.length}
                        onChange={e => handleSelectAll(e.target.checked)}
                      />
                    </TableCell>
                    <TableCell>PSID</TableCell>
                    <TableCell>Name</TableCell>
                    <TableCell>Email</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Tags</TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Added</TableCell>
                    <TableCell align='center'>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {contacts.map(contact => (
                    <TableRow key={contact.id} hover selected={selectedIds.includes(contact.id)}>
                      <TableCell padding='checkbox'>
                        <Checkbox
                          slotProps={{ input: { 'aria-label': `Select ${contact.name || contact.psid}` } }}
                          checked={selectedIds.includes(contact.id)}
                          onChange={e => handleSelectOne(contact.id, e.target.checked)}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography className='font-medium'>{contact.psid}</Typography>
                      </TableCell>
                      <TableCell>
                        <Box className='flex items-center gap-2'>
                          {contact.profile_pic ? (
                            <Avatar src={contact.profile_pic} alt={contact.name} sx={{ width: 28, height: 28 }} />
                          ) : (
                            <Avatar sx={{ width: 28, height: 28, fontSize: 14 }}>
                              {contact.name ? contact.name.charAt(0).toUpperCase() : '?'}
                            </Avatar>
                          )}
                          <Typography>{contact.name || '-'}</Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography>{contact.email || '-'}</Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={contact.opted_in ? 'Opted in' : 'Opted out'}
                          color={contact.opted_in ? 'success' : 'default'}
                          size='small'
                          variant='tonal'
                        />
                      </TableCell>
                      <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                        <div className='flex gap-1 flex-wrap'>
                          {contact.tags && contact.tags.length > 0 ? (
                            contact.tags
                              .slice(0, 3)
                              .map((tag, i) => <Chip key={i} label={tag} size='small' variant='outlined' />)
                          ) : (
                            <Typography variant='body2' color='text.secondary'>
                              -
                            </Typography>
                          )}
                          {contact.tags && contact.tags.length > 3 && (
                            <Chip label={`+${contact.tags.length - 3}`} size='small' variant='outlined' />
                          )}
                        </div>
                      </TableCell>
                      <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                        <Typography variant='body2'>{formatDay(contact.created_at)}</Typography>
                      </TableCell>
                      <TableCell align='center'>
                        <IconButton
                          size='small'
                          aria-label='Contact actions'
                          onClick={e => {
                            setAnchorEl(e.currentTarget)
                            setMenuContactId(contact.id)
                            setMenuContact(contact)
                          }}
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
              count={totalCount}
              rowsPerPage={rowsPerPage}
              page={page}
              onPageChange={(_, newPage) => setPage(newPage)}
              onRowsPerPageChange={e => {
                setRowsPerPage(parseInt(e.target.value, 10))
                setPage(0)
              }}
              rowsPerPageOptions={[10, 25, 50, 100]}
            />
          </>
        )}
      </Card>

      {/* Action Menu */}
      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
        <MenuItem
          onClick={() => {
            setAnchorEl(null)

            if (menuContact) {
              openEditDialog(menuContact)
            }
          }}
        >
          <i className='tabler-edit text-[18px] mr-2' />
          Edit
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchorEl(null)
            setDeletingId(menuContactId)
            setDeleteDialogOpen(true)
          }}
        >
          <i className='tabler-trash text-[18px] mr-2' />
          Delete
        </MenuItem>
      </Menu>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Delete contact</DialogTitle>
        <DialogContent>
          <Typography>Are you sure you want to delete this contact? This action cannot be undone.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button variant='contained' color='error' onClick={handleDelete}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      {/* Bulk Delete Dialog */}
      <Dialog open={bulkDeleteDialogOpen} onClose={() => setBulkDeleteDialogOpen(false)}>
        <DialogTitle>Delete {selectedIds.length} Contacts</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete {selectedIds.length} selected contacts? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBulkDeleteDialogOpen(false)}>Cancel</Button>
          <Button
            variant='contained'
            color='error'
            onClick={handleBulkDelete}
            disabled={bulkDeleting}
            startIcon={bulkDeleting ? <CircularProgress size={18} /> : undefined}
          >
            {bulkDeleting ? 'Deleting...' : `Delete ${selectedIds.length} Contacts`}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add Contact Dialog */}
      <Dialog open={addDialogOpen} onClose={() => setAddDialogOpen(false)} maxWidth='sm' fullWidth>
        <DialogTitle>Add contact</DialogTitle>
        <DialogContent>
          <div className='flex flex-col gap-4 mt-2'>
            <TextField
              fullWidth
              label='PSID *'
              placeholder='e.g. 1234567890123456'
              value={newContact.psid}
              onChange={e => setNewContact({ ...newContact, psid: e.target.value })}
              helperText='The Facebook Page-Scoped ID for this user'
            />
            <TextField
              fullWidth
              label='Name'
              placeholder='Full name'
              value={newContact.name}
              onChange={e => setNewContact({ ...newContact, name: e.target.value })}
            />
            <TextField
              fullWidth
              label='Email'
              placeholder='email@example.com'
              value={newContact.email}
              onChange={e => setNewContact({ ...newContact, email: e.target.value })}
              type='email'
            />
            {availableGroups.length > 0 && (
              <FormControl fullWidth size='small'>
                <InputLabel>Groups</InputLabel>
                <Select
                  multiple
                  value={selectedGroupIds}
                  label='Groups'
                  onChange={e => setSelectedGroupIds(e.target.value as number[])}
                  renderValue={selected => (
                    <div className='flex gap-1 flex-wrap'>
                      {(selected as number[]).map(id => {
                        const group = availableGroups.find(g => g.id === id)

                        return group ? <Chip key={id} label={group.name} size='small' /> : null
                      })}
                    </div>
                  )}
                >
                  {availableGroups.map(group => (
                    <MenuItem key={group.id} value={group.id}>
                      <Checkbox checked={selectedGroupIds.includes(group.id)} />
                      {group.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
          </div>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddDialogOpen(false)}>Cancel</Button>
          <Button
            variant='contained'
            onClick={handleAddContact}
            disabled={addingContact}
            startIcon={addingContact ? <CircularProgress size={18} /> : undefined}
          >
            {addingContact ? 'Adding...' : 'Add contact'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit Contact Dialog */}
      <Dialog open={editDialogOpen} onClose={() => setEditDialogOpen(false)} maxWidth='sm' fullWidth>
        <DialogTitle>Edit contact</DialogTitle>
        <DialogContent>
          {editingContact && (
            <div className='flex flex-col gap-4 mt-2'>
              <TextField
                fullWidth
                label='PSID *'
                value={editingContact.psid}
                onChange={e => setEditingContact({ ...editingContact, psid: e.target.value })}
              />
              <TextField
                fullWidth
                label='Name'
                value={editingContact.name || ''}
                onChange={e => setEditingContact({ ...editingContact, name: e.target.value })}
              />
              <TextField
                fullWidth
                label='Email'
                value={editingContact.email || ''}
                onChange={e => setEditingContact({ ...editingContact, email: e.target.value })}
                type='email'
              />
              {availableGroups.length > 0 ? (
                <FormControl fullWidth size='small'>
                  <InputLabel>Groups</InputLabel>
                  <Select
                    multiple
                    value={editGroupIds}
                    label='Groups'
                    onChange={e => setEditGroupIds(e.target.value as number[])}
                    renderValue={selected => (
                      <div className='flex gap-1 flex-wrap'>
                        {(selected as number[]).map(id => {
                          const group = availableGroups.find(g => g.id === id)

                          return group ? <Chip key={id} label={group.name} size='small' /> : null
                        })}
                      </div>
                    )}
                  >
                    {availableGroups.map(group => (
                      <MenuItem key={group.id} value={group.id}>
                        <Checkbox checked={editGroupIds.includes(group.id)} />
                        {group.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              ) : (
                <Typography variant='body2' color='text.secondary'>
                  No groups created yet. Create groups from the Groups page first.
                </Typography>
              )}
            </div>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialogOpen(false)}>Cancel</Button>
          <Button
            variant='contained'
            onClick={handleEditContact}
            disabled={savingEdit}
            startIcon={savingEdit ? <CircularProgress size={18} /> : undefined}
          >
            {savingEdit ? 'Saving...' : 'Save changes'}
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

export default MessengerContactList
