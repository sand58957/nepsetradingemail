// React Imports
import { useEffect, useRef, useState } from 'react'

// Next Imports
import { useRouter } from 'next/navigation'

// MUI Imports
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import LinearProgress from '@mui/material/LinearProgress'
import Skeleton from '@mui/material/Skeleton'

// Type Imports
import type { OwnCampaign } from '@/services/ownCampaigns'
import type { CampaignStatus } from '@/types/email'

// Component Imports
import LoadError from '@components/dashboard/LoadError'
import PageHeader from '@components/dashboard/PageHeader'
import Panel from '@components/dashboard/Panel'
import StatStrip from '@components/dashboard/StatStrip'
import StatusChip from '@components/dashboard/StatusChip'
import { EmailFrame } from '../../automations/EmailPreview'
import { peopleText } from './AudiencePicker'
import CampaignPeople from './CampaignPeople'

// Hook Imports
import useLoad from '@/hooks/useLoad'

// Service Imports
import ownCampaignService from '@/services/ownCampaigns'

// Util Imports
import { formatCount, formatDateTime, formatPercent } from '@components/dashboard/format'

// Style Imports
import styles from './Own.module.css'

type Question = { title: string; text: string; no: string; yes: string; action: () => Promise<void> }

type Props = {
  campaign: OwnCampaign
  locale: string
  onChange: (campaign: OwnCampaign) => void
}

/** How a campaign is doing, once it is scheduled or on its way */
const CampaignReport = ({ campaign, locale, onChange }: Props) => {
  // Hooks
  const router = useRouter()
  const { data: mail, failed, reload } = useLoad(() => ownCampaignService.preview(campaign.id))

  // States
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [question, setQuestion] = useState<Question | null>(null)

  // Refs
  const onChangeRef = useRef(onChange)

  // Vars
  const { id, status } = campaign
  const audience = campaign.to_everyone ? 'all subscribers' : campaign.lists.map(({ name }) => name).join(', ')
  const done = campaign.to_send - campaign.waiting

  useEffect(() => {
    onChangeRef.current = onChange
  })

  // The numbers move while it is sending
  useEffect(() => {
    const seconds = { running: 3, scheduled: 20 }[status as string]

    if (!seconds) return

    const timer = setInterval(() => {
      if (document.hidden) return

      ownCampaignService
        .getById(id)
        .then(latest => onChangeRef.current(latest))
        .catch(() => {}) // the next round asks again
    }, seconds * 1000)

    return () => clearInterval(timer)
  }, [id, status])

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setProblem('')

    try {
      await action()
    } catch (error: any) {
      setProblem(error?.response?.data?.message || 'That didn’t work. Please try again.')
    } finally {
      setBusy(false)
      setQuestion(null)
    }
  }

  const move = (to: CampaignStatus) => async () => onChange(await ownCampaignService.setStatus(id, to))

  const copy = async () => router.push(`/${locale}/campaigns/${(await ownCampaignService.copy(id)).id}`)

  const stop: Question = {
    title: 'Stop this campaign for good?',
    text: `${peopleText(campaign.waiting)} won’t get it. You can’t carry on later, only send a copy.`,
    no: 'Don’t stop it',
    yes: 'Stop it',
    action: move('cancelled')
  }

  const remove: Question = {
    title: 'Delete this campaign?',
    text: 'The email, its numbers and the list of who got it go for good. You can’t undo this.',
    no: 'Keep it',
    yes: 'Delete',
    action: async () => {
      await ownCampaignService.delete(id)
      router.push(`/${locale}/campaigns/list`)
    }
  }

  const button = (label: string, onClick: () => void, main = false) => (
    <Button
      variant={main ? 'contained' : 'outlined'}
      color={main ? 'primary' : 'secondary'}
      disabled={busy}
      onClick={onClick}
    >
      {label}
    </Button>
  )

  const actions: Partial<Record<CampaignStatus, React.ReactNode>> = {
    scheduled: (
      <>
        {button('Change it', () => run(move('draft')))}
        {button(
          'Send now',
          () =>
            setQuestion({
              title: 'Send it now?',
              text: `It goes to ${audience} right away, not at its time.`,
              no: 'Not yet',
              yes: 'Send now',
              action: move('running')
            }),
          true
        )}
      </>
    ),
    running: button('Pause', () => run(move('paused'))),
    paused: (
      <>
        {button('Stop for good', () => setQuestion(stop))}
        {button('Carry on', () => run(move('running')), true)}
      </>
    )
  }

  return (
    <div className='flex flex-col gap-6'>
      <PageHeader
        channel='email'
        title={campaign.name}
        back={{ label: 'Campaigns', href: `/${locale}/campaigns/list` }}
        status={<StatusChip status={status} />}
        description={
          status === 'scheduled' && campaign.send_at
            ? `Goes to ${audience} on ${formatDateTime(campaign.send_at)}`
            : `To ${audience || 'lists that were deleted'}${campaign.started_at ? `, ${formatDateTime(campaign.started_at)}` : ''}`
        }
        actions={
          actions[status] ?? (
            <>
              {button('Delete', () => setQuestion(remove))}
              {button('Make a copy', () => run(copy))}
            </>
          )
        }
      />

      {problem && (
        <Alert severity='error' onClose={() => setProblem('')}>
          {problem}
        </Alert>
      )}
      {status === 'paused' && campaign.status_reason && <Alert severity='warning'>{campaign.status_reason}</Alert>}

      {status === 'scheduled' ? null : (
        <>
          {campaign.waiting > 0 && status !== 'cancelled' && (
            <Card className={styles.progress}>
              <p>
                {status === 'running' ? 'Sending' : 'Paused'}: {formatCount(done)} of {formatCount(campaign.to_send)}
              </p>
              <LinearProgress
                variant='determinate'
                value={(done / campaign.to_send) * 100}
                aria-label='How many are done'
              />
            </Card>
          )}

          <StatStrip
            stats={[
              {
                label: 'Sent',
                value: formatCount(campaign.sent),
                hint: `${formatPercent(campaign.sent, campaign.to_send)} of ${formatCount(campaign.to_send)}`
              },
              {
                label: status === 'cancelled' ? 'Not sent' : 'Still to send',
                value: formatCount(campaign.waiting),
                hint: status === 'cancelled' ? 'You stopped it before' : 'Waiting for their turn'
              },
              {
                label: 'Not delivered',
                value: formatCount(campaign.failed),
                hint: campaign.unsure
                  ? `and ${formatCount(campaign.unsure)} we aren’t sure about`
                  : 'Refused by the mail service'
              },
              { label: 'Left out', value: formatCount(campaign.skipped), hint: 'Unsubscribed before their turn' }
            ]}
          />
        </>
      )}

      <div className={status === 'scheduled' ? undefined : styles.report}>
        <Panel title='Email'>
          {failed && <LoadError onRetry={reload} message='We couldn’t show the email.' />}
          {mail ? <EmailFrame mail={mail} /> : !failed && <Skeleton variant='rounded' height={400} />}
        </Panel>
        {status !== 'scheduled' && (
          <CampaignPeople id={id} version={`${status} ${campaign.sent} ${campaign.failed} ${campaign.skipped}`} />
        )}
      </div>

      <Dialog open={!!question} onClose={() => setQuestion(null)}>
        <DialogTitle>{question?.title}</DialogTitle>
        <DialogContent>
          <DialogContentText>{question?.text}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button color='secondary' disabled={busy} onClick={() => setQuestion(null)}>
            {question?.no}
          </Button>
          <Button variant='contained' disabled={busy} onClick={() => question && run(question.action)}>
            {question?.yes}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

export default CampaignReport
