'use client'

import { useEffect, useState, useRef, useCallback } from 'react'

import { useParams, useRouter } from 'next/navigation'

import { useSession } from 'next-auth/react'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Button from '@mui/material/Button'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import TextField from '@mui/material/TextField'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogActions from '@mui/material/DialogActions'
import Alert from '@mui/material/Alert'

// Component Imports
import PageHeader from '@components/dashboard/PageHeader'
import TableMessage from '@components/dashboard/TableMessage'

// Util Imports
import { formatDay } from '@components/dashboard/format'

import type { Locale } from '@configs/i18n'

import { userService } from '@/services/users'
import type { User } from '@/services/users'
import { getRoleLabel, getRoleColor } from '@/utils/roles'
import { getLocalizedUrl } from '@/utils/i18n'

const UserListView = () => {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; user: User | null }>({
    open: false,
    user: null
  })

  const [editDialog, setEditDialog] = useState<{ open: boolean; user: User | null }>({
    open: false,
    user: null
  })

  const [editForm, setEditForm] = useState({ name: '', email: '', is_active: true, password: '', role: '' })
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const router = useRouter()
  const { lang: locale } = useParams()
  const { data: session } = useSession()

  // Coerce to a number: the API's user.id is numeric, but session.user.id arrives as a string,
  // so a strict `5 === "5"` would make the self-edit / self-delete guards below never fire.
  const rawUserId = (session as any)?.user?.id
  const currentUserId = rawUserId != null ? Number(rawUserId) : undefined

  // Debounce search input
  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value)

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
    }

    debounceTimerRef.current = setTimeout(() => {
      setDebouncedSearch(value)
    }, 400)
  }, [])

  const fetchUsers = async () => {
    try {
      setLoading(true)
      setError('')

      const params: { role?: string; query?: string } = {}

      if (roleFilter) params.role = roleFilter
      if (debouncedSearch) params.query = debouncedSearch

      const result = await userService.list(params)

      setUsers(result.data || [])
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load users')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleFilter, debouncedSearch])

  const handleDelete = async () => {
    if (!deleteDialog.user) return

    // Guard: prevent self-deletion
    if (currentUserId && deleteDialog.user.id === currentUserId) {
      setError('You cannot delete your own account')
      setDeleteDialog({ open: false, user: null })

      return
    }

    setDeleting(true)

    try {
      await userService.delete(deleteDialog.user.id)
      setDeleteDialog({ open: false, user: null })
      fetchUsers()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete user')
      setDeleteDialog({ open: false, user: null })
    } finally {
      setDeleting(false)
    }
  }

  const handleEditOpen = (user: User) => {
    setEditForm({
      name: user.name,
      email: user.email,
      is_active: user.is_active,
      password: '',
      role: user.role
    })
    setEditDialog({ open: true, user })
  }

  const handleEditSave = async () => {
    if (!editDialog.user) return

    // Validate form
    if (!editForm.name.trim()) {
      setError('Name is required')

      return
    }

    if (!editForm.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editForm.email)) {
      setError('A valid email address is required')

      return
    }

    if (editForm.password && editForm.password.length < 8) {
      setError('Password must be at least 8 characters')

      return
    }

    setSaving(true)
    setError('')

    try {
      // Update user details
      const updatePayload: any = {}

      if (editForm.name !== editDialog.user.name) updatePayload.name = editForm.name
      if (editForm.email !== editDialog.user.email) updatePayload.email = editForm.email
      if (editForm.is_active !== editDialog.user.is_active) updatePayload.is_active = editForm.is_active
      if (editForm.password) updatePayload.password = editForm.password

      if (Object.keys(updatePayload).length > 0) {
        await userService.update(editDialog.user.id, updatePayload)
      }

      // Update role if changed (guard against self-role-change)
      if (editForm.role !== editDialog.user.role) {
        if (currentUserId && editDialog.user.id === currentUserId) {
          setError('You cannot change your own role')

          return
        }

        await userService.updateRole(editDialog.user.id, { role: editForm.role })
      }

      setEditDialog({ open: false, user: null })
      fetchUsers()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update user')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className='mbe-6'>
        <PageHeader
          title='Users'
          description='Everyone who can sign in'
          actions={
            <Button
              variant='contained'
              onClick={() => router.push(getLocalizedUrl('/admin/users/create', locale as Locale))}
            >
              Add user
            </Button>
          }
        />
      </div>
      <Card>
        <CardContent>
          {/* Filters */}
          <Box className='flex gap-4 mb-6 flex-wrap'>
            <TextField
              size='small'
              placeholder='Search by name or email...'
              value={searchQuery}
              onChange={e => handleSearchChange(e.target.value)}
              sx={{ minWidth: { xs: '100%', sm: 250 } }}
              InputProps={{
                startAdornment: <i className='tabler-search mr-2 text-textSecondary' />
              }}
            />
            <FormControl size='small' sx={{ minWidth: { xs: '100%', sm: 150 } }}>
              <InputLabel>Role</InputLabel>
              <Select value={roleFilter} label='Role' onChange={e => setRoleFilter(e.target.value)}>
                <MenuItem value=''>All roles</MenuItem>
                <MenuItem value='superadmin'>Super admin</MenuItem>
                <MenuItem value='admin'>Admin</MenuItem>
                <MenuItem value='user'>Staff</MenuItem>
                <MenuItem value='subscriber'>Subscriber</MenuItem>
              </Select>
            </FormControl>
          </Box>

          {error && (
            <Alert severity='error' className='mb-4'>
              {error}
            </Alert>
          )}

          {loading ? (
            <Box className='flex justify-center p-8'>
              <CircularProgress />
            </Box>
          ) : (
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table sx={{ minWidth: 650 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>Email</TableCell>
                    <TableCell>Role</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Created</TableCell>
                    <TableCell align='right'>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {users.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} align='center'>
                        <TableMessage>
                          <Typography color='text.secondary' className='py-4'>
                            No users found
                          </Typography>
                        </TableMessage>
                      </TableCell>
                    </TableRow>
                  ) : (
                    users.map(user => (
                      <TableRow key={user.id} hover>
                        <TableCell>
                          <Typography className='font-medium'>{user.name}</Typography>
                        </TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell>
                          <Chip
                            label={getRoleLabel(user.role)}
                            color={getRoleColor(user.role)}
                            size='small'
                            variant='tonal'
                          />
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={user.is_active ? 'Active' : 'Inactive'}
                            color={user.is_active ? 'success' : 'default'}
                            size='small'
                            variant='tonal'
                          />
                        </TableCell>
                        <TableCell>
                          <Typography variant='body2' color='text.secondary'>
                            {formatDay(user.created_at)}
                          </Typography>
                        </TableCell>
                        <TableCell align='right'>
                          <IconButton
                            size='small'
                            aria-label={`Edit ${user.name}`}
                            onClick={() => handleEditOpen(user)}
                          >
                            <i className='tabler-edit text-lg' />
                          </IconButton>
                          {(!currentUserId || user.id !== currentUserId) && (
                            <IconButton
                              size='small'
                              aria-label={`Delete ${user.name}`}
                              onClick={() => setDeleteDialog({ open: true, user })}
                            >
                              <i className='tabler-trash text-lg' />
                            </IconButton>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialog.open} onClose={() => !deleting && setDeleteDialog({ open: false, user: null })}>
        <DialogTitle>Delete user</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete <strong>{deleteDialog.user?.name}</strong> ({deleteDialog.user?.email})?
            This action cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialog({ open: false, user: null })} disabled={deleting}>
            Cancel
          </Button>
          <Button onClick={handleDelete} color='error' variant='contained' disabled={deleting}>
            {deleting ? <CircularProgress size={20} /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog
        open={editDialog.open}
        onClose={() => !saving && setEditDialog({ open: false, user: null })}
        maxWidth='sm'
        fullWidth
      >
        <DialogTitle>Edit user</DialogTitle>
        <DialogContent>
          <Box className='flex flex-col gap-4 mt-2'>
            <TextField
              label='Name'
              fullWidth
              value={editForm.name}
              onChange={e => setEditForm({ ...editForm, name: e.target.value })}
              disabled={saving}
            />
            <TextField
              label='Email'
              fullWidth
              type='email'
              value={editForm.email}
              onChange={e => setEditForm({ ...editForm, email: e.target.value })}
              disabled={saving}
            />
            <FormControl
              fullWidth
              disabled={saving || (currentUserId != null && editDialog.user?.id === currentUserId)}
            >
              <InputLabel>Role</InputLabel>
              <Select
                value={editForm.role}
                label='Role'
                onChange={e => setEditForm({ ...editForm, role: e.target.value })}
              >
                <MenuItem value='superadmin'>Super admin</MenuItem>
                <MenuItem value='admin'>Admin</MenuItem>
                <MenuItem value='user'>Staff</MenuItem>
                <MenuItem value='subscriber'>Subscriber</MenuItem>
              </Select>
            </FormControl>
            <FormControl fullWidth disabled={saving}>
              <InputLabel>Status</InputLabel>
              <Select
                value={editForm.is_active ? 'active' : 'inactive'}
                label='Status'
                onChange={e => setEditForm({ ...editForm, is_active: e.target.value === 'active' })}
              >
                <MenuItem value='active'>Active</MenuItem>
                <MenuItem value='inactive'>Inactive</MenuItem>
              </Select>
            </FormControl>
            <TextField
              label='New Password (leave blank to keep current)'
              fullWidth
              type='password'
              value={editForm.password}
              onChange={e => setEditForm({ ...editForm, password: e.target.value })}
              disabled={saving}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialog({ open: false, user: null })} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleEditSave} variant='contained' disabled={saving}>
            {saving ? <CircularProgress size={20} /> : 'Save Changes'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

export default UserListView
