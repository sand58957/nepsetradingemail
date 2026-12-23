// React Imports
import { useState } from 'react'

// MUI Imports
import Chip from '@mui/material/Chip'
import type { ChipProps } from '@mui/material/Chip'
import TablePagination from '@mui/material/TablePagination'

// Third-party Imports
import classnames from 'classnames'

// Component Imports
import EmptyState from '@components/dashboard/EmptyState'
import LoadError from '@components/dashboard/LoadError'
import Panel from '@components/dashboard/Panel'

// Hook Imports
import useLoad from '@/hooks/useLoad'

// Service Imports
import automationService from '@/services/automation'

// Util Imports
import { formatDateTime } from '@components/dashboard/format'

// Style Imports
import dashboardStyles from '@components/dashboard/dashboard.module.css'
import styles from './Automation.module.css'

const statuses: Record<string, { label: string; color: ChipProps['color'] }> = {
  sent: { label: 'Sent', color: 'success' },
  sending: { label: 'Sending', color: 'primary' },
  waiting: { label: 'Trying again', color: 'warning' },
  failed: { label: 'Not delivered', color: 'error' },
  unknown: { label: 'Not sure', color: 'default' }
}

const perPage = 10

/** Who got which email of an automation */
const AutomationLog = ({ automationId }: { automationId: number }) => {
  // States
  const [page, setPage] = useState(0)

  // Hooks
  const { data, failed, reload } = useLoad(
    () => automationService.getLogs(automationId, { page: page + 1, per_page: perPage }),
    `${automationId}-${page}`
  )

  return (
    <Panel title='What was sent' flush>
      {failed && <LoadError onRetry={reload} message='We couldn’t load what was sent.' />}
      {data && !data.data.length && (
        <EmptyState icon='tabler-mail-check' title='Nothing sent yet'>
          Every email this automation sends is listed here, with the person who got it.
        </EmptyState>
      )}
      {data && data.data.length > 0 && (
        <div className={dashboardStyles.campaignsBox}>
          <table className={classnames(dashboardStyles.campaigns, styles.log)}>
            <thead>
              <tr>
                <th scope='col'>Person</th>
                <th scope='col'>Status</th>
                <th scope='col'>Email</th>
                <th scope='col'>When</th>
              </tr>
            </thead>
            <tbody>
              {data.data.map(log => {
                const status = statuses[log.status] ?? { label: log.status, color: 'default' }

                return (
                  <tr key={log.id}>
                    <td className='[overflow-wrap:anywhere]'>
                      {log.name || log.email || 'Deleted subscriber'}
                      {log.name && <span className={dashboardStyles.campaignMeta}>{log.email}</span>}
                    </td>
                    <td>
                      <Chip size='small' variant='tonal' {...status} />
                    </td>
                    <td data-label='Email'>
                      {log.details.subject}
                      {log.details.reason && log.status !== 'sent' && (
                        <span className={dashboardStyles.campaignMeta}>{log.details.reason}</span>
                      )}
                    </td>
                    <td data-label='When'>{formatDateTime(log.created_at)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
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

export default AutomationLog
