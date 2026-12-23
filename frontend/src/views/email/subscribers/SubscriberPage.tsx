'use client'

import { useState } from 'react'

// MUI Imports
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Box from '@mui/material/Box'

// Hook Imports
import useOwnEmailBook from '@/hooks/useOwnEmailBook'

// Component Imports
import PageHeader from '@components/dashboard/PageHeader'

// Tab Components
import SubscriberListTable from './SubscriberListTable'
import SubscriberSegments from './SubscriberSegments'
import SubscriberGroups from './SubscriberGroups'
import SubscriberFields from './SubscriberFields'
import SubscriberStats from './SubscriberStats'
import SubscriberCleanup from './SubscriberCleanup'
import SubscriberImport from './SubscriberImport'

const tabs = [
  { label: 'All subscribers', Content: SubscriberListTable },
  { label: 'Segments', Content: SubscriberSegments, shared: true },
  { label: 'Groups', Content: SubscriberGroups, shared: true },
  { label: 'Fields', Content: SubscriberFields, shared: true },
  { label: 'Stats', Content: SubscriberStats, shared: true },
  { label: 'Clean up inactive', Content: SubscriberCleanup, shared: true },
  { label: 'Import', Content: SubscriberImport }
]

const SubscriberPage = () => {
  // States
  const [activeTab, setActiveTab] = useState(tabs[0].label)

  // Hooks
  const ownBook = useOwnEmailBook()

  // Vars
  const shownTabs = tabs.filter(tab => !ownBook || !tab.shared)
  const { label: current, Content } = shownTabs.find(tab => tab.label === activeTab) ?? shownTabs[0]

  return (
    <div className='flex flex-col gap-6'>
      <PageHeader channel='email' title='Subscribers' />

      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Tabs
          value={current}
          onChange={(_, label) => setActiveTab(label)}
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
          {shownTabs.map(({ label }) => (
            <Tab key={label} label={label} value={label} />
          ))}
        </Tabs>
      </Box>

      <Content />
    </div>
  )
}

export default SubscriberPage
