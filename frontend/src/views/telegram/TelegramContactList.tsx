'use client'

// React Imports
import { useState, useEffect, useCallback } from 'react'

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
import Stepper from '@mui/material/Stepper'
import Step from '@mui/material/Step'
import StepLabel from '@mui/material/StepLabel'
import StepContent from '@mui/material/StepContent'

// Component Imports
import Collapse from '@mui/material/Collapse'

import PageHeader from '@components/dashboard/PageHeader'

// Util Imports
import { formatDay } from '@components/dashboard/format'

// Service Imports
import telegramService from '@/services/telegram'

// Type Imports
import type { TelegramContact, TelegramContactGroup } from '@/types/telegram'

const TelegramContactList = () => {
  const router = useRouter()
  const { lang } = useParams()
  const locale = (lang as string) || 'en'

  // State
  const [contacts, setContacts] = useState<TelegramContact[]>([])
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
  const [editingContact, setEditingContact] = useState<TelegramContact | null>(null)
  const [newContact, setNewContact] = useState({ chat_id: '', username: '', first_name: '', last_name: '' })
  const [addingContact, setAddingContact] = useState(false)
  const [availableGroups, setAvailableGroups] = useState<TelegramContactGroup[]>([])
  const [selectedGroupIds, setSelectedGroupIds] = useState<number[]>([])
  const [savingEdit, setSavingEdit] = useState(false)

  // Bulk delete
  const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = useState(false)
  const [bulkDeleting, setBulkDeleting] = useState(false)

  // Action menu
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const [menuContactId, setMenuContactId] = useState<number | null>(null)
  const [menuContact, setMenuContact] = useState<TelegramContact | null>(null)

  // QR Code & Guide
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('')
  const [uploadingQR, setUploadingQR] = useState(false)
  const [botUsername, setBotUsername] = useState<string>('')
  const [showGuide, setShowGuide] = useState(true)

  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success'
  })

  // Fetch settings (QR code URL & bot username)
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await telegramService.getSettings()

        if (response.data?.settings) {
          setQrCodeUrl(response.data.settings.qr_code_url || '')
          setBotUsername(response.data.settings.bot_username || '')
        }
      } catch {
        // Silently fail
      }
    }

    fetchSettings()
  }, [])

  // Handle QR code upload
  const handleQRUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]

    if (!file) return

    // Validate
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setSnackbar({ open: true, message: 'Only PNG, JPEG, and WebP images are allowed', severity: 'error' })

      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setSnackbar({ open: true, message: 'File too large (max 5MB)', severity: 'error' })

      return
    }

    setUploadingQR(true)

    try {
      const response = await telegramService.uploadQR(file)

      setQrCodeUrl(response.data.url)
      setSnackbar({ open: true, message: 'QR code uploaded successfully', severity: 'success' })
    } catch {
      setSnackbar({ open: true, message: 'Failed to upload QR code', severity: 'error' })
    } finally {
      setUploadingQR(false)
    }

    // Reset input
    e.target.value = ''
  }

  // Handle QR code delete
  const handleQRDelete = async () => {
    try {
      await telegramService.deleteQR()
      setQrCodeUrl('')
      setSnackbar({ open: true, message: 'QR code removed', severity: 'success' })
    } catch {
      setSnackbar({ open: true, message: 'Failed to remove QR code', severity: 'error' })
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
        const response = await telegramService.getContactTags()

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
        const response = await telegramService.getGroups()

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
      const response = await telegramService.getContacts({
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
      await telegramService.deleteContact(deletingId)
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
          await telegramService.deleteContact(id)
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
    if (!newContact.chat_id) {
      setSnackbar({ open: true, message: 'Chat ID is required', severity: 'error' })

      return
    }

    setAddingContact(true)

    try {
      await telegramService.createContact({
        ...newContact,
        chat_id: Number(newContact.chat_id),
        group_ids: selectedGroupIds.length > 0 ? selectedGroupIds : undefined
      })
      setSnackbar({ open: true, message: 'Contact added', severity: 'success' })
      setAddDialogOpen(false)
      setNewContact({ chat_id: '', username: '', first_name: '', last_name: '' })
      setSelectedGroupIds([])
      fetchContacts()
    } catch {
      setSnackbar({ open: true, message: 'Failed to add contact', severity: 'error' })
    } finally {
      setAddingContact(false)
    }
  }

  // State for edit group selection
  const [editGroupIds, setEditGroupIds] = useState<number[]>([])
  const [loadingEditGroups, setLoadingEditGroups] = useState(false)

  // Open edit dialog and fetch contact's current groups
  const openEditDialog = async (contact: TelegramContact) => {
    setEditingContact({ ...contact })
    setEditDialogOpen(true)
    setLoadingEditGroups(true)

    try {
      const response = await telegramService.getContactGroups(contact.id)

      setEditGroupIds(response.data || [])
    } catch {
      setEditGroupIds([])
    } finally {
      setLoadingEditGroups(false)
    }
  }

  // Edit contact
  const handleEditContact = async () => {
    if (!editingContact) return

    setSavingEdit(true)

    try {
      await telegramService.updateContact(editingContact.id, {
        chat_id: editingContact.chat_id,
        username: editingContact.username,
        first_name: editingContact.first_name,
        last_name: editingContact.last_name,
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
      const blob = await telegramService.exportContacts()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')

      a.href = url
      a.download = 'telegram_contacts.csv'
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

  const getDisplayName = (contact: TelegramContact) => {
    if (contact.first_name || contact.last_name) {
      return `${contact.first_name || ''} ${contact.last_name || ''}`.trim()
    }

    return contact.username ? `@${contact.username}` : '-'
  }

  return (
    <>
      <div className='mbe-6'>
        <PageHeader
          channel='telegram'
          title='Telegram contacts'
          description={`${totalCount.toLocaleString('en-US')} in total`}
        />
      </div>

      {/* Subscription Guide & QR Code Section */}
      <Card className='mb-6'>
        <CardHeader
          title='How people subscribe'
          subheader='Share these steps with your audience to grow your Telegram subscriber list'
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
                      <Typography className='font-medium'>Open Telegram</Typography>
                    </StepLabel>
                    <StepContent>
                      <Typography variant='body2' color='text.secondary'>
                        Open the Telegram app on your phone or desktop. If you don&apos;t have it, download it from{' '}
                        <a
                          href='https://telegram.org'
                          target='_blank'
                          rel='noopener noreferrer'
                          className='text-primary'
                        >
                          telegram.org
                        </a>
                      </Typography>
                    </StepContent>
                  </Step>
                  <Step active expanded>
                    <StepLabel>
                      <Typography className='font-medium'>Find the Bot</Typography>
                    </StepLabel>
                    <StepContent>
                      <Typography variant='body2' color='text.secondary'>
                        {botUsername ? (
                          <>
                            Search for <strong>@{botUsername}</strong> in Telegram, or scan the QR code shown here.
                          </>
                        ) : (
                          <>Search for the bot username in Telegram, or scan the QR code shown here.</>
                        )}
                      </Typography>
                      {botUsername && (
                        <Box className='mt-2'>
                          <Chip
                            label={`t.me/${botUsername}`}
                            color='primary'
                            size='small'
                            variant='outlined'
                            onClick={() => window.open(`https://t.me/${botUsername}`, '_blank')}
                            icon={<i className='tabler-brand-telegram text-[16px]' />}
                          />
                        </Box>
                      )}
                    </StepContent>
                  </Step>
                  <Step active expanded>
                    <StepLabel>
                      <Typography className='font-medium'>Subscribe with code</Typography>
                    </StepLabel>
                    <StepContent>
                      <Typography variant='body2' color='text.secondary'>
                        Send the subscription command with your access code:
                      </Typography>
                      <Box
                        className='mt-2 p-2 rounded'
                        sx={{ bgcolor: 'action.hover', fontFamily: 'monospace', fontSize: 14 }}
                      >
                        {/* A generic placeholder: this used to print one account's real code to everyone. */}
                        /start YOUR_ACCESS_CODE
                      </Box>
                      <Typography variant='caption' color='text.secondary' className='mt-1 block'>
                        Without the correct code, the bot will not subscribe you.
                      </Typography>
                    </StepContent>
                  </Step>
                  <Step active expanded>
                    <StepLabel>
                      <Typography className='font-medium'>Done!</Typography>
                    </StepLabel>
                    <StepContent>
                      <Typography variant='body2' color='text.secondary'>
                        You&apos;ll receive a confirmation message. You&apos;re now subscribed and will receive campaign
                        messages. To unsubscribe, send <strong>/stop</strong> or block the bot.
                      </Typography>
                    </StepContent>
                  </Step>
                </Stepper>
              </Grid>

              {/* Right: QR Code Upload/Display */}
              <Grid size={{ xs: 12, md: 5 }}>
                <Typography variant='subtitle1' className='font-semibold mb-4'>
                  Bot QR code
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
                        alt='Telegram Bot QR Code'
                        sx={{
                          maxWidth: 220,
                          maxHeight: 220,
                          width: '100%',
                          borderRadius: 2,
                          boxShadow: 2
                        }}
                      />
                      <Typography variant='body2' color='text.secondary' align='center'>
                        {botUsername ? `@${botUsername}` : 'Scan to subscribe'}
                      </Typography>
                      <Box className='flex gap-2'>
                        <Button
                          size='small'
                          variant='outlined'
                          component='label'
                          startIcon={uploadingQR ? <CircularProgress size={16} /> : <i className='tabler-replace' />}
                          disabled={uploadingQR}
                        >
                          Replace
                          <input
                            type='file'
                            hidden
                            accept='image/png,image/jpeg,image/webp'
                            onChange={handleQRUpload}
                          />
                        </Button>
                        <Button
                          size='small'
                          variant='outlined'
                          color='error'
                          startIcon={<i className='tabler-trash' />}
                          onClick={handleQRDelete}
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
                        Upload your Telegram bot QR code to display here
                      </Typography>
                      <Button
                        variant='contained'
                        size='small'
                        component='label'
                        startIcon={uploadingQR ? <CircularProgress size={16} /> : <i className='tabler-upload' />}
                        disabled={uploadingQR}
                      >
                        {uploadingQR ? 'Uploading...' : 'Upload QR code'}
                        <input type='file' hidden accept='image/png,image/jpeg,image/webp' onChange={handleQRUpload} />
                      </Button>
                      <Typography variant='caption' color='text.secondary'>
                        PNG, JPEG, or WebP (max 5MB)
                      </Typography>
                    </>
                  )}
                </Box>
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
                onClick={() => router.push(`/${locale}/telegram/contacts/import`)}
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
                placeholder='Search by chat ID, username, or name...'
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
                    <TableCell>Chat ID</TableCell>
                    <TableCell>Username</TableCell>
                    <TableCell>Name</TableCell>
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
                          slotProps={{ input: { 'aria-label': `Select ${contact.name || contact.chat_id}` } }}
                          checked={selectedIds.includes(contact.id)}
                          onChange={e => handleSelectOne(contact.id, e.target.checked)}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography className='font-medium'>{contact.chat_id}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography>{contact.username ? `@${contact.username}` : '-'}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography>{getDisplayName(contact)}</Typography>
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
              label='Chat ID *'
              placeholder='e.g. 123456789'
              value={newContact.chat_id}
              onChange={e => setNewContact({ ...newContact, chat_id: e.target.value })}
              helperText='The Telegram chat ID (numeric)'
              type='number'
            />
            <TextField
              fullWidth
              label='Username'
              placeholder='e.g. johndoe'
              value={newContact.username}
              onChange={e => setNewContact({ ...newContact, username: e.target.value })}
              helperText='Telegram username (without @)'
            />
            <TextField
              fullWidth
              label='First name'
              placeholder='First name'
              value={newContact.first_name}
              onChange={e => setNewContact({ ...newContact, first_name: e.target.value })}
            />
            <TextField
              fullWidth
              label='Last name'
              placeholder='Last name'
              value={newContact.last_name}
              onChange={e => setNewContact({ ...newContact, last_name: e.target.value })}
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
                label='Chat ID *'
                value={editingContact.chat_id}
                onChange={e => setEditingContact({ ...editingContact, chat_id: Number(e.target.value) })}
                type='number'
              />
              <TextField
                fullWidth
                label='Username'
                value={editingContact.username || ''}
                onChange={e => setEditingContact({ ...editingContact, username: e.target.value })}
              />
              <TextField
                fullWidth
                label='First name'
                value={editingContact.first_name || ''}
                onChange={e => setEditingContact({ ...editingContact, first_name: e.target.value })}
              />
              <TextField
                fullWidth
                label='Last name'
                value={editingContact.last_name || ''}
                onChange={e => setEditingContact({ ...editingContact, last_name: e.target.value })}
              />
              {loadingEditGroups ? (
                <Box display='flex' justifyContent='center' py={1}>
                  <CircularProgress size={24} />
                </Box>
              ) : availableGroups.length > 0 ? (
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
            disabled={savingEdit || loadingEditGroups}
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

export default TelegramContactList
