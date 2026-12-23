// React Imports
import { useState } from 'react'

// MUI Imports
import Chip from '@mui/material/Chip'
import type { ChipProps } from '@mui/material/Chip'
import MenuItem from '@mui/material/MenuItem'
import TablePagination from '@mui/material/TablePagination'
import TextField from '@mui/material/TextField'

// Third-party Imports
import classnames from 'classnames'

// Component Imports
import LoadError from '@components/dashboard/LoadError'
import Panel from '@components/dashboard/Panel'
import TableMessage from '@components/dashboard/TableMessage'

// Hook Imports
import useLoad from '@/hooks/useLoad'

// Service Imports
import ownCampaignService from '@/services/ownCampaigns'

// Util Imports
import { formatDateTime } from '@components/dashboard/format'

// Style Imports
import dashboardStyles from '@components/dashboard/dashboard.module.css'
import styles from './Own.module.css'

const results: Record<string, { label: string; color: ChipProps['color'] }> = {
  sent: { label: 'Sent', color: 'success' },
  sending: { label: 'Sending', color: 'primary' },
  waiting: { label: 'Waiting', color: 'default' },
  failed: { label: 'Not delivered', color: 'error' },
  skipped: { label: 'Left out', color: 'default' },
  unknown: { label: 'Not sure', color: 'warning' }
}

const choices = [
  { value: '', label: 'Everyone' },
  { value: 'sent', label: 'Got it' },
  { value: 'failed,skipped,unknown', label: 'Didn’t get it' },
  { value: 'waiting,sending', label: 'Still waiting' }
]

const perPage = 10

/** Who a campaign went to, and what became of each email */
const CampaignPeople = ({ id, version }: { id: number; version: string }) => {
  // States
  const [page, setPage] = useState(0)
  const [status, setStatus] = useState('')

  // Hooks
  const { data, failed, reload } = useLoad(
    () => ownCampaignService.getRecipients(id, { page: page + 1, per_page: perPage, status }),
    `${page} ${status} ${version}`
  )

  return (
    <Panel title='People' flush>
      <div className={styles.search}>
        <TextField
          select
          size='small'
          label='Show'
          value={status}
          className='sm:is-56'
          onChange={event => {
            setStatus(event.target.value)
            setPage(0)
          }}
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
        >
          {choices.map(({ value, label }) => (
            <MenuItem key={label} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
      </div>
      {failed && <LoadError onRetry={reload} message='We couldn’t load who got it.' />}
      {data && (
        <div className={dashboardStyles.campaignsBox}>
          {data.results.length ? (
            <table className={classnames(dashboardStyles.campaigns, styles.people)}>
              <thead>
                <tr>
                  <th scope='col'>Person</th>
                  <th scope='col'>Result</th>
                  <th scope='col'>When</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map(person => (
                  <tr key={person.id}>
                    <td className='[overflow-wrap:anywhere]'>
                      {person.name || person.email}
                      {person.name && <span className={dashboardStyles.campaignMeta}>{person.email}</span>}
                    </td>
                    <td>
                      <Chip
                        size='small'
                        variant='tonal'
                        {...(results[person.status] ?? { label: person.status, color: 'default' })}
                      />
                    </td>
                    <td>
                      {['waiting', 'sending'].includes(person.status) ? '–' : formatDateTime(person.updated_at)}
                      {person.reason && <span className={dashboardStyles.campaignMeta}>{person.reason}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <TableMessage>
              <p className='p-8 text-center text-textSecondary'>Nobody here</p>
            </TableMessage>
          )}
          {data.total > perPage && (
            <TablePagination
              component='div'
              count={data.total}
              page={page}
              rowsPerPage={perPage}
              rowsPerPageOptions={[]}
              onPageChange={(_, next) => setPage(next)}
            />
          )}
        </div>
      )}
    </Panel>
  )
}

export default CampaignPeople
