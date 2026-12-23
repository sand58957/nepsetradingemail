'use client'

// React Imports
import { useEffect, useRef, useState } from 'react'

// Next Imports
import Link from 'next/link'
import { useParams } from 'next/navigation'

// MUI Imports
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormLabel from '@mui/material/FormLabel'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import TextField from '@mui/material/TextField'

// Type Imports
import type {
  AutomationData,
  AutomationOptions,
  AutomationPayload,
  AutomationStepConfig,
  DelayUnit
} from '@/services/automation'

// Component Imports
import LoadError from '@components/dashboard/LoadError'
import PageHeader from '@components/dashboard/PageHeader'
import Panel from '@components/dashboard/Panel'
import AutomationLog from './AutomationLog'
import AutomationNotices from './AutomationNotices'
import EmailPreview from './EmailPreview'

// Hook Imports
import useLoad from '@/hooks/useLoad'

// Service Imports
import automationService from '@/services/automation'

// Style Imports
import styles from './Automation.module.css'

/** One email of the series, with the wait in front of it */
type Email = {
  key: number
  id?: number
  waitId?: number
  unit: DelayUnit | 'now'
  amount: string
  subject: string
  body: string
  hasButton: boolean
  buttonText: string
  buttonUrl: string
}

type Form = {
  name: string
  description: string
  listId: number | null
  senderId: number | null
  leaveWithList: boolean
  emails: Email[]
}

const maxEmails = 20
const minutesIn: Record<DelayUnit, number> = { minutes: 1, hours: 60, days: 1440 }

let lastKey = 0

const newEmail = (values: Partial<Email> = {}): Email => ({
  key: ++lastKey,
  unit: 'now',
  amount: '1',
  subject: '',
  body: '',
  hasButton: false,
  buttonText: '',
  buttonUrl: '',
  ...values
})

const emptyForm = (): Form => ({
  name: 'Welcome series',
  description: '',
  listId: null,
  senderId: null,
  leaveWithList: true,
  emails: [newEmail()]
})

const readWait = (minutes: number): Pick<Email, 'unit' | 'amount'> => {
  if (!minutes) return { unit: 'now', amount: '1' }

  const unit = (['days', 'hours', 'minutes'] as const).find(name => minutes % minutesIn[name] === 0) ?? 'minutes'

  return { unit, amount: String(minutes / minutesIn[unit]) }
}

const toForm = (automation: AutomationData): Form => {
  const emails: Email[] = []
  let wait: { id?: number; minutes: number } = { minutes: 0 }

  for (const step of automation.steps ?? []) {
    if (step.step_type === 'wait') {
      wait = { id: step.id, minutes: wait.minutes + step.delay_minutes }
    } else {
      const { subject = '', body = '', button_text: buttonText = '', button_url: buttonUrl = '' } = step.config

      emails.push(
        newEmail({
          id: step.id,
          waitId: wait.id,
          ...readWait(wait.minutes),
          subject,
          body,
          buttonText,
          buttonUrl,
          hasButton: !!(buttonText || buttonUrl)
        })
      )
      wait = { minutes: 0 }
    }
  }

  return {
    name: automation.name,
    description: automation.description,
    listId: automation.trigger_config.list_id ?? null,
    senderId: automation.trigger_config.sender_id ?? null,
    leaveWithList: automation.trigger_config.exit_criteria === 'no_longer_meets_entry',
    emails: emails.length ? emails : [newEmail()]
  }
}

const emailConfig = ({ subject, body, hasButton, buttonText, buttonUrl }: Email): AutomationStepConfig => ({
  subject,
  body,
  ...(hasButton && { button_text: buttonText, button_url: buttonUrl.trim() })
})

const toPayload = (form: Form): AutomationPayload => ({
  name: form.name,
  description: form.description,
  trigger_type: 'subscriber_added',
  trigger_config: {
    list_id: form.listId,
    sender_id: form.senderId,
    exit_criteria: form.leaveWithList ? 'no_longer_meets_entry' : 'all_emails_sent'
  },
  steps: form.emails.flatMap(email => {
    const step = { id: email.id, step_type: 'send_email' as const, config: emailConfig(email), delay_minutes: 0 }

    if (email.unit === 'now') return [step]

    const amount = Math.max(Math.round(Number(email.amount)) || 1, 1)

    return [
      {
        id: email.waitId,
        step_type: 'wait' as const,
        config: { delay_value: amount, delay_unit: email.unit },
        delay_minutes: amount * minutesIn[email.unit]
      },
      step
    ]
  })
})

type EditorProps = {
  saved: AutomationData | null
  options: AutomationOptions
  locale: string
}

const Editor = ({ saved, options, locale }: EditorProps) => {
  // States
  const [automation, setAutomation] = useState(saved)
  const [form, setForm] = useState<Form>(() => (saved ? toForm(saved) : emptyForm()))
  const [changed, setChanged] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ good: boolean; text: string } | null>(null)
  const [previewing, setPreviewing] = useState<Email | null>(null)

  // Refs
  const messageRef = useRef<HTMLDivElement>(null)

  // Vars
  const active = !!automation?.is_active
  const list = options.lists.find(({ id }) => id === form.listId)
  const sender = options.senders.find(({ id }) => id === form.senderId) ?? options.senders[0]

  useEffect(() => {
    if (message) messageRef.current?.scrollIntoView({ block: 'center' })
  }, [message])

  // The browser asks before it closes a page with unsaved emails
  useEffect(() => {
    if (!changed) return

    const ask = (event: BeforeUnloadEvent) => event.preventDefault()

    window.addEventListener('beforeunload', ask)

    return () => window.removeEventListener('beforeunload', ask)
  }, [changed])

  const update = (values: Partial<Form>) => {
    setForm(current => ({ ...current, ...values }))
    setChanged(true)
  }

  const updateEmail = (key: number, values: Partial<Email>) =>
    update({ emails: form.emails.map(email => (email.key === key ? { ...email, ...values } : email)) })

  const run = async (action: () => Promise<string>) => {
    setBusy(true)
    setMessage(null)

    try {
      setMessage({ good: true, text: await action() })
    } catch (error: any) {
      setMessage({ good: false, text: error?.response?.data?.message || 'That didn’t work. Please try again.' })
    } finally {
      setBusy(false)
    }
  }

  const store = async () => {
    const payload = toPayload(form)

    const result = automation
      ? await automationService.update(automation.id, payload)
      : await automationService.create(payload)

    setAutomation(result)
    setForm(toForm(result))
    setChanged(false)

    // From now on this page is the page of the new automation, also after a reload
    if (!automation) window.history.replaceState(null, '', `/${locale}/automations/${result.id}`)

    return result
  }

  const save = () =>
    run(async () => {
      await store()

      return active ? 'Saved. Emails that haven’t gone out yet use your changes.' : 'Saved. It isn’t switched on yet.'
    })

  const switchOn = () =>
    run(async () => {
      const { id } = await store()

      setAutomation(await automationService.toggleStatus(id))

      return list
        ? `It’s on. Everyone who joins ${list.name} from now on gets these emails.`
        : 'It’s on. Every new subscriber gets these emails from now on.'
    })

  const switchOff = () =>
    run(async () => {
      if (automation) setAutomation(await automationService.toggleStatus(automation.id))

      return 'It’s off. People in the middle of it carry on when you switch it on again.'
    })

  return (
    <div className='flex flex-col gap-6'>
      <PageHeader
        channel='email'
        title={automation ? automation.name : 'New automation'}
        back={{ label: 'Automations', href: `/${locale}/automations/list` }}
        status={
          automation && (
            <Chip
              size='small'
              variant='tonal'
              color={active ? 'success' : 'default'}
              label={active ? 'On' : 'Switched off'}
            />
          )
        }
        actions={
          <>
            <Button variant='outlined' color='secondary' disabled={busy} onClick={active ? switchOff : save}>
              {active ? 'Switch off' : 'Save for later'}
            </Button>
            <Button variant='contained' disabled={busy} onClick={active ? save : switchOn}>
              {active ? 'Save changes' : 'Save and switch on'}
            </Button>
          </>
        }
      />

      <AutomationNotices options={options} locale={locale} />

      <div ref={messageRef} aria-live='polite' className='empty:hidden'>
        {message && (
          <Alert severity={message.good ? 'success' : 'error'} onClose={() => setMessage(null)}>
            {message.text}
          </Alert>
        )}
      </div>

      <div className={styles.editor}>
        <Panel title='Settings'>
          <div className={styles.fields}>
            <TextField
              label='Name'
              required
              value={form.name}
              onChange={event => update({ name: event.target.value })}
              helperText='Only you see this'
            />

            <TextField
              select
              label='Who gets it'
              value={form.listId ?? 'all'}
              onChange={event => update({ listId: event.target.value === 'all' ? null : Number(event.target.value) })}
              helperText='Only people who join after you switch it on'
            >
              <MenuItem value='all'>Every new subscriber</MenuItem>
              {options.lists.map(({ id, name }) => (
                <MenuItem key={id} value={id}>
                  New people on {name}
                </MenuItem>
              ))}
              {form.listId && !list && (
                <MenuItem value={form.listId} disabled>
                  A list that was deleted
                </MenuItem>
              )}
            </TextField>

            {form.listId && (
              <FormControl>
                <FormLabel id='automation-end'>When someone leaves the list</FormLabel>
                <RadioGroup
                  aria-labelledby='automation-end'
                  value={form.leaveWithList ? 'stop' : 'finish'}
                  onChange={event => update({ leaveWithList: event.target.value === 'stop' })}
                >
                  <FormControlLabel value='stop' control={<Radio />} label='Stop the emails' />
                  <FormControlLabel value='finish' control={<Radio />} label='Send the rest anyway' />
                </RadioGroup>
              </FormControl>
            )}

            {options.senders.length > 1 && (
              <TextField
                select
                label='Sent from'
                value={sender.id}
                onChange={event => update({ senderId: Number(event.target.value) })}
              >
                {options.senders.map(({ id, from_email: address }) => (
                  <MenuItem key={id} value={id}>
                    {address}
                  </MenuItem>
                ))}
              </TextField>
            )}

            <p className={styles.note}>
              {options.senders.length === 1 && (
                <>
                  Sent from {sender.from_name}, {sender.from_email}.{' '}
                </>
              )}
              Every email has an unsubscribe link at the bottom. Whoever uses it gets nothing more from you.
              {!options.lists.length && !options.uses_shared_lists && (
                <>
                  {' '}
                  You have no lists yet. <Link href={`/${locale}/lists`}>Create a list</Link>
                </>
              )}
            </p>
          </div>
        </Panel>

        <Panel title='Emails'>
          <ol className={styles.series}>
            <li>
              <span className={styles.mark}>
                <i className='tabler-user-plus' aria-hidden='true' />
              </span>
              <p className={styles.start}>{list ? `Someone joins ${list.name}` : 'Someone becomes a subscriber'}</p>
            </li>

            {form.emails.map((email, index) => (
              <li key={email.key} className={styles.wide}>
                <span className={styles.mark}>
                  <i className='tabler-mail' aria-hidden='true' />
                </span>
                <div className={styles.email}>
                  <div className={styles.emailHead}>
                    <h3>Email {index + 1}</h3>
                    <div className='flex'>
                      <Button size='small' onClick={() => setPreviewing(email)}>
                        Preview
                      </Button>
                      {form.emails.length > 1 && (
                        <IconButton
                          aria-label={`Remove email ${index + 1}`}
                          onClick={() => update({ emails: form.emails.filter(({ key }) => key !== email.key) })}
                        >
                          <i className='tabler-trash' />
                        </IconButton>
                      )}
                    </div>
                  </div>

                  <div className={styles.when}>
                    <span>Send it</span>
                    {email.unit !== 'now' && (
                      <TextField
                        size='small'
                        type='number'
                        className={styles.amount}
                        value={email.amount}
                        onChange={event => updateEmail(email.key, { amount: event.target.value })}
                        slotProps={{
                          htmlInput: { min: 1, max: 365, 'aria-label': `How long to wait before email ${index + 1}` }
                        }}
                      />
                    )}
                    <TextField
                      select
                      size='small'
                      className={styles.unit}
                      value={email.unit}
                      onChange={event => updateEmail(email.key, { unit: event.target.value as Email['unit'] })}
                      slotProps={{ htmlInput: { 'aria-label': `When to send email ${index + 1}` } }}
                    >
                      <MenuItem value='now'>right away</MenuItem>
                      <MenuItem value='minutes'>minutes later</MenuItem>
                      <MenuItem value='hours'>hours later</MenuItem>
                      <MenuItem value='days'>days later</MenuItem>
                    </TextField>
                  </div>

                  <TextField
                    label='Subject'
                    value={email.subject}
                    onChange={event => updateEmail(email.key, { subject: event.target.value })}
                    slotProps={{ htmlInput: { maxLength: 150 } }}
                  />
                  <TextField
                    label='Message'
                    multiline
                    minRows={5}
                    maxRows={18}
                    value={email.body}
                    onChange={event => updateEmail(email.key, { body: event.target.value })}
                    helperText='{name} becomes the person’s name. Leave an empty line to start a new paragraph.'
                  />

                  {email.hasButton ? (
                    <div className={styles.button}>
                      <TextField
                        label='Button text'
                        value={email.buttonText}
                        onChange={event => updateEmail(email.key, { buttonText: event.target.value })}
                        slotProps={{ htmlInput: { maxLength: 40 } }}
                      />
                      <TextField
                        label='Opens this page'
                        type='url'
                        placeholder='https://'
                        value={email.buttonUrl}
                        onChange={event => updateEmail(email.key, { buttonUrl: event.target.value })}
                      />
                      <IconButton
                        aria-label={`Remove the button of email ${index + 1}`}
                        onClick={() => updateEmail(email.key, { hasButton: false })}
                      >
                        <i className='tabler-x' />
                      </IconButton>
                    </div>
                  ) : (
                    <Button
                      className='justify-self-start'
                      startIcon={<i className='tabler-plus' />}
                      onClick={() => updateEmail(email.key, { hasButton: true })}
                    >
                      Add a button
                    </Button>
                  )}
                </div>
              </li>
            ))}

            <li>
              <span className={styles.mark}>
                <i className='tabler-plus' aria-hidden='true' />
              </span>
              <Button
                size='small'
                className={styles.add}
                disabled={form.emails.length >= maxEmails}
                onClick={() => update({ emails: [...form.emails, newEmail({ unit: 'days' })] })}
              >
                Add another email
              </Button>
            </li>
          </ol>
        </Panel>
      </div>

      {automation && <AutomationLog automationId={automation.id} />}

      {previewing && (
        <EmailPreview
          load={() => automationService.preview(emailConfig(previewing), form.senderId)}
          onClose={() => setPreviewing(null)}
        />
      )}
    </div>
  )
}

const AutomationEditor = ({ automationId }: { automationId?: number }) => {
  // Hooks
  const { lang } = useParams()
  const locale = String(lang)

  const { data, failed, reload } = useLoad(async () => {
    const [options, saved] = await Promise.all([
      automationService.getOptions(),
      automationId ? automationService.getById(automationId) : null
    ])

    return { options, saved }
  })

  if (failed) return <LoadError onRetry={reload} message='We couldn’t load this automation.' />

  if (!data) {
    return (
      <div className='flex justify-center p-16'>
        <CircularProgress aria-label='Loading' />
      </div>
    )
  }

  return <Editor saved={data.saved} options={data.options} locale={locale} />
}

export default AutomationEditor
