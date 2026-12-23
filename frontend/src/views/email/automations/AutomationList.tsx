'use client'

// React Imports
import { useState } from 'react'

// Next Imports
import Link from 'next/link'
import { useParams } from 'next/navigation'

// MUI Imports
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Switch from '@mui/material/Switch'

// Third-party Imports
import classnames from 'classnames'

// Type Imports
import type { AutomationData } from '@/services/automation'

// Component Imports
import EmptyState from '@components/dashboard/EmptyState'
import LoadError from '@components/dashboard/LoadError'
import PageHeader from '@components/dashboard/PageHeader'
import StatStrip from '@components/dashboard/StatStrip'
import AutomationNotices from './AutomationNotices'

// Hook Imports
import useLoad from '@/hooks/useLoad'

// Service Imports
import automationService from '@/services/automation'

// Util Imports
import { formatCount } from '@components/dashboard/format'

// Style Imports
import dashboardStyles from '@components/dashboard/dashboard.module.css'
import styles from './Automation.module.css'

const sum = (automations: AutomationData[], key: 'people_in_progress' | 'emails_sent') =>
  formatCount(automations.reduce((total, automation) => total + automation[key], 0))

const AutomationList = () => {
  // Hooks
  const { lang } = useParams()
  const locale = String(lang)

  const { data, setData, loading, failed, reload } = useLoad(async () => {
    const [automations, options] = await Promise.all([automationService.getAll(), automationService.getOptions()])

    return { automations, options }
  })

  // States
  const [problem, setProblem] = useState<{ id: number; message: string } | null>(null)
  const [switching, setSwitching] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<AutomationData | null>(null)

  // Vars
  const automations = data?.automations ?? []
  const options = data?.options
  const createHref = `/${locale}/automations/create`
  const left = options ? Math.max(options.monthly_limit - options.monthly_used, 0) : 0

  const startOf = (automation: AutomationData) => {
    if (!automation.list_id) return 'Starts for every new subscriber'

    const list = options?.lists.find(({ id }) => id === automation.list_id)

    return list ? `Starts when someone joins ${list.name}` : 'Its list was deleted'
  }

  const change = async (automation: AutomationData, action: () => Promise<AutomationData | void>) => {
    setProblem(null)

    try {
      const changed = await action()

      setData(
        current =>
          current && {
            ...current,
            automations: changed
              ? current.automations.map(item => (item.id === changed.id ? changed : item))
              : current.automations.filter(item => item.id !== automation.id)
          }
      )
    } catch (error: any) {
      setProblem({
        id: automation.id,
        message: `${automation.name}: ${error?.response?.data?.message || 'That didn’t work. Please try again.'}`
      })
    }
  }

  const toggle = async (automation: AutomationData) => {
    setSwitching(automation.id)
    await change(automation, () => automationService.toggleStatus(automation.id))
    setSwitching(null)
  }

  return (
    <div className='flex flex-col gap-6'>
      <PageHeader
        channel='email'
        title='Automations'
        description='Emails that send themselves when someone joins your list'
        actions={
          <Button component={Link} href={createHref} variant='contained'>
            Create automation
          </Button>
        }
      />

      {options && <AutomationNotices options={options} locale={locale} />}

      {problem && (
        <Alert
          severity='error'
          action={
            <Button component={Link} href={`/${locale}/automations/${problem.id}`} color='inherit' size='small'>
              Open it
            </Button>
          }
        >
          {problem.message}
        </Alert>
      )}

      {failed && <LoadError onRetry={reload} message='We couldn’t load your automations.' />}

      {options && automations.length > 0 && (
        <StatStrip
          stats={[
            {
              label: 'Switched on',
              value: automations.filter(automation => automation.is_active).length,
              hint: `of ${automations.length}`
            },
            { label: 'People in a series', value: sum(automations, 'people_in_progress'), hint: 'Getting emails now' },
            { label: 'Emails sent', value: sum(automations, 'emails_sent'), hint: 'By all automations' },
            options.monthly_limit < 0
              ? { label: 'Left this month', value: 'No limit', hint: 'In your plan' }
              : {
                  label: 'Left this month',
                  value: formatCount(left),
                  hint: `of ${formatCount(options.monthly_limit)} in your plan`
                }
          ]}
        />
      )}

      {loading && !data ? (
        <div className='flex justify-center p-16'>
          <CircularProgress aria-label='Loading' />
        </div>
      ) : (
        data && (
          <Card>
            {automations.length ? (
              <div className={dashboardStyles.campaignsBox}>
                <table className={classnames(dashboardStyles.campaigns, styles.list)}>
                  <thead>
                    <tr>
                      <th scope='col'>Name</th>
                      <th scope='col'>On</th>
                      <th scope='col' className={dashboardStyles.number}>
                        Emails in it
                      </th>
                      <th scope='col' className={dashboardStyles.number}>
                        People in it
                      </th>
                      <th scope='col' className={dashboardStyles.number}>
                        Sent
                      </th>
                      <th scope='col'>
                        <span className='sr-only'>Delete</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {automations.map(automation => (
                      <tr key={automation.id}>
                        <td>
                          <Link
                            href={`/${locale}/automations/${automation.id}`}
                            className={dashboardStyles.campaignName}
                          >
                            {automation.name}
                          </Link>
                          <span className={dashboardStyles.campaignMeta}>{startOf(automation)}</span>
                        </td>
                        <td>
                          <Switch
                            checked={automation.is_active}
                            disabled={switching === automation.id}
                            onChange={() => toggle(automation)}
                            slotProps={{ input: { 'aria-label': `Run ${automation.name}` } }}
                          />
                        </td>
                        <td data-label='Emails in it' className={dashboardStyles.number}>
                          {automation.email_count}
                        </td>
                        <td data-label='People in it' className={dashboardStyles.number}>
                          {formatCount(automation.people_in_progress)}
                        </td>
                        <td data-label='Sent' className={dashboardStyles.number}>
                          {formatCount(automation.emails_sent)}
                        </td>
                        <td className='text-end'>
                          <IconButton aria-label={`Delete ${automation.name}`} onClick={() => setDeleting(automation)}>
                            <i className='tabler-trash' />
                          </IconButton>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon='tabler-mail-forward'
                title='No automations yet'
                action={
                  <Button component={Link} href={createHref} variant='contained'>
                    Create your first automation
                  </Button>
                }
              >
                Welcome new subscribers with a series of emails. You write it once, and everyone who joins gets it.
              </EmptyState>
            )}
          </Card>
        )
      )}

      <Dialog open={!!deleting} onClose={() => setDeleting(null)}>
        <DialogTitle>Delete {deleting?.name}?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {deleting?.people_in_progress
              ? `${formatCount(deleting.people_in_progress)} people are still in it and won’t get the rest of the emails. `
              : ''}
            Its emails and the record of what was sent go too. You can’t undo this.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)} color='secondary'>
            Keep it
          </Button>
          <Button
            color='error'
            variant='contained'
            onClick={() => {
              if (deleting) change(deleting, () => automationService.delete(deleting.id))
              setDeleting(null)
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

export default AutomationList
