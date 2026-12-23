'use client'

import { useState, useEffect } from 'react'

// Next Imports
import { useSearchParams } from 'next/navigation'

// Third-party Imports
import { isAxiosError } from 'axios'
import { useSession } from 'next-auth/react'

// MUI Imports
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import Snackbar from '@mui/material/Snackbar'
import Alert from '@mui/material/Alert'
import CircularProgress from '@mui/material/CircularProgress'

// Component Imports
import EmptyState from '@components/dashboard/EmptyState'
import LoadError from '@components/dashboard/LoadError'
import PageHeader from '@components/dashboard/PageHeader'

// Tab Components
import CompanyProfileTab from './CompanyProfileTab'
import DefaultSettingsTab from './DefaultSettingsTab'
import DomainsTab from './DomainsTab'
import EcommerceTab from './EcommerceTab'
import SetupGuideTab from './SetupGuideTab'
import WASettings from '@/views/whatsapp/WASettings'
import SMSSettingsView from '@/views/sms/SMSSettings'
import MessengerSettings from '@/views/messenger/MessengerSettings'
import WhatsAppWidgetTab from './WhatsAppWidgetTab'

// Services
import accountSettingsService from '@/services/accountSettings'

// Utils
import { isAdmin } from '@/utils/roles'

// Types
import type { AccountSettings } from '@/types/email'

const domainsTab = 2

const AdminSettings = () => {
  const [activeTab, setActiveTab] = useState(useSearchParams().get('tab') === 'domains' ? domainsTab : 0)
  const [loading, setLoading] = useState(true)
  const [settings, setSettings] = useState<AccountSettings | null>(null)
  const [notAllowed, setNotAllowed] = useState(false)

  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success'
  })

  const fetchSettings = async () => {
    try {
      setLoading(true)

      const response = await accountSettingsService.getAll()

      setSettings(response.data)
    } catch (err) {
      setNotAllowed(isAxiosError(err) && err.response?.status === 403)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSettings()
  }, [])

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue)
  }

  const handleSaveSuccess = (message: string) => {
    setSnackbar({ open: true, message, severity: 'success' })
    fetchSettings()
  }

  const handleSaveError = (message: string) => {
    setSnackbar({ open: true, message, severity: 'error' })
  }

  const handleCloseSnackbar = () => {
    setSnackbar(prev => ({ ...prev, open: false }))
  }

  if (loading) {
    return (
      <div className='flex items-center justify-center min-h-[400px]'>
        <CircularProgress />
      </div>
    )
  }

  return (
    <div className='flex flex-col gap-6'>
      <PageHeader channel='email' title='Email settings' />

      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant='scrollable'
          scrollButtons='auto'
          sx={{
            '& .MuiTab-root': {
              textTransform: 'none',
              fontWeight: 500,
              fontSize: '0.9rem',
              minWidth: 'auto',
              px: 3
            }
          }}
        >
          <Tab label='Company profile' />
          <Tab label='Default settings' />
          <Tab label='Domains' />
          <Tab label='E-commerce integration' />
          <Tab label='Setup guide' />
          <Tab label='WhatsApp settings' />
          <Tab label='SMS settings' />
          <Tab label='Messenger settings' />
          <Tab label='WhatsApp widget' />
        </Tabs>
      </Box>

      {/* Error state when settings failed to load */}
      {!settings && !loading && (
        <Card>
          {notAllowed ? (
            <EmptyState icon='tabler-lock' title='Only administrators can change these settings'>
              Ask the person who manages your account if something here needs changing.
            </EmptyState>
          ) : (
            <LoadError onRetry={fetchSettings} message='We couldn’t load your settings.' />
          )}
        </Card>
      )}

      {/* Tab Panels */}
      {activeTab === 0 && settings && (
        <CompanyProfileTab
          data={settings.company_profile}
          onSaveSuccess={handleSaveSuccess}
          onSaveError={handleSaveError}
        />
      )}
      {activeTab === 1 && settings && (
        <DefaultSettingsTab
          data={settings.brand_defaults}
          onSaveSuccess={handleSaveSuccess}
          onSaveError={handleSaveError}
        />
      )}
      {activeTab === domainsTab && <DomainsTab onSaveSuccess={handleSaveSuccess} onSaveError={handleSaveError} />}
      {activeTab === 3 && settings && (
        <EcommerceTab data={settings.ecommerce} onSaveSuccess={handleSaveSuccess} onSaveError={handleSaveError} />
      )}
      {activeTab === 4 && <SetupGuideTab />}
      {activeTab === 5 && <WASettings />}
      {activeTab === 6 && <SMSSettingsView />}
      {activeTab === 7 && <MessengerSettings />}
      {activeTab === 8 && <WhatsAppWidgetTab />}

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} variant='filled'>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </div>
  )
}

/** Customers set the domains their emails come from. Everything else here is for admins. */
const CustomerSettings = () => {
  const [message, setMessage] = useState<{ text: string; severity: 'success' | 'error' } | null>(null)

  return (
    <div className='flex flex-col gap-6'>
      <PageHeader channel='email' title='Email settings' description='The domains your emails come from' />
      {message && (
        <Alert severity={message.severity} onClose={() => setMessage(null)}>
          {message.text}
        </Alert>
      )}
      <DomainsTab
        sendingOnly
        onSaveSuccess={text => setMessage({ text, severity: 'success' })}
        onSaveError={text => setMessage({ text, severity: 'error' })}
      />
    </div>
  )
}

const SettingsPage = () => {
  const { data, status } = useSession()

  if (status === 'loading') {
    return (
      <div className='flex items-center justify-center min-h-[400px]'>
        <CircularProgress />
      </div>
    )
  }

  return isAdmin(data?.role ?? '') ? <AdminSettings /> : <CustomerSettings />
}

export default SettingsPage
