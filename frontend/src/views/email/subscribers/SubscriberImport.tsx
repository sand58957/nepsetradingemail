'use client'

import { useState, useEffect } from 'react'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Box from '@mui/material/Box'

// Component Imports
import StatStrip from '@components/dashboard/StatStrip'

// Util Imports
import { formatCount, formatPercent } from '@components/dashboard/format'

// Hook Imports
import useOwnEmailBook from '@/hooks/useOwnEmailBook'

import type { ImportAnalytics } from '@/types/email'
import importService from '@/services/import'

import CSVImportWizard from './import/CSVImportWizard'
import APIImport from './import/APIImport'
import WebhookImport from './import/WebhookImport'
import ImportHistoryTable from './import/ImportHistoryTable'

/** Imports into the shared lists, with their history and webhooks */
const SharedImport = () => {
  const [activeSubTab, setActiveSubTab] = useState(0)
  const [analytics, setAnalytics] = useState<ImportAnalytics | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchAnalytics = async () => {
    try {
      const res = await importService.getAnalytics()

      setAnalytics(res.data)
    } catch {
      // Silently fail - analytics cards will show 0
      setAnalytics({
        total_imports: 0,
        total_records: 0,
        total_successful: 0,
        total_failed: 0,
        total_skipped: 0,
        active_webhooks: 0,
        suppressed_emails: 0
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAnalytics()
  }, [])

  return (
    <div className='flex flex-col gap-6'>
      <StatStrip
        loading={loading}
        stats={[
          { label: 'Imports', value: formatCount(analytics?.total_imports) },
          { label: 'People added', value: formatCount(analytics?.total_successful) },
          {
            label: 'Success rate',
            value: analytics?.total_records ? formatPercent(analytics.total_successful, analytics.total_records) : '–'
          },
          { label: 'Active webhooks', value: formatCount(analytics?.active_webhooks) }
        ]}
      />

      {/* Sub-Tabs */}
      <Card>
        <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
          <Tabs
            variant='scrollable'
            value={activeSubTab}
            onChange={(_, v) => setActiveSubTab(v)}
            sx={{
              '& .MuiTab-root': {
                textTransform: 'none',
                fontWeight: 500,
                fontSize: '0.875rem',
                minWidth: 'auto',
                px: 3
              }
            }}
          >
            <Tab label='CSV' />
            <Tab label='API' />
            <Tab label='Webhook' />
            <Tab label='History' />
          </Tabs>
        </Box>
        <CardContent>
          {activeSubTab === 0 && <CSVImportWizard onImportComplete={fetchAnalytics} />}
          {activeSubTab === 1 && <APIImport onImportComplete={fetchAnalytics} />}
          {activeSubTab === 2 && <WebhookImport onWebhookChange={fetchAnalytics} />}
          {activeSubTab === 3 && <ImportHistoryTable />}
        </CardContent>
      </Card>
    </div>
  )
}

const SubscriberImport = () => {
  const ownBook = useOwnEmailBook()

  if (!ownBook) return <SharedImport />

  return (
    <Card>
      <CardContent>
        <CSVImportWizard ownBook />
      </CardContent>
    </Card>
  )
}

export default SubscriberImport
