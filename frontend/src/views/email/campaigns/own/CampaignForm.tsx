// React Imports
import { useEffect, useRef, useState } from 'react'

// Next Imports
import Link from 'next/link'

// MUI Imports
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'

// Type Imports
import type { AutomationOptions } from '@/services/automation'
import type { EmailDesign, EmailKind, OwnCampaign, OwnCampaignPayload } from '@/services/ownCampaigns'

// Component Imports
import PageHeader from '@components/dashboard/PageHeader'
import Panel from '@components/dashboard/Panel'
import StatusChip from '@components/dashboard/StatusChip'
import AutomationNotices from '../../automations/AutomationNotices'
import EmailPreview from '../../automations/EmailPreview'
import AudiencePicker from './AudiencePicker'
import DesignPanel from './DesignPanel'
import SendDialog from './SendDialog'
import TestDialog from './TestDialog'

// Service Imports
import ownCampaignService from '@/services/ownCampaigns'

// Style Imports
import styles from '../../automations/Automation.module.css'

/** Somebody can try both ways of writing before they choose, so the form keeps both */
type Form = {
  name: string
  subject: string
  preheader: string
  kind: EmailKind
  text: string
  hasButton: boolean
  buttonText: string
  buttonUrl: string
  html: string
  design?: EmailDesign
  senderId: number | null
  everyone: boolean
  lists: number[]
}

export type CampaignStart = Partial<Pick<Form, 'subject' | 'kind' | 'html' | 'design'>>

const emptyForm = (start?: CampaignStart): Form => ({
  name: '',
  subject: '',
  preheader: '',
  kind: 'plain',
  text: '',
  hasButton: false,
  buttonText: '',
  buttonUrl: '',
  html: '',
  senderId: null,
  everyone: false,
  lists: [],
  ...start
})

const toForm = (campaign: OwnCampaign): Form => ({
  name: campaign.name,
  subject: campaign.subject,
  preheader: campaign.preheader,
  kind: campaign.content_type,
  text: campaign.content_type === 'plain' ? campaign.body : '',
  hasButton: !!(campaign.button_text || campaign.button_url),
  buttonText: campaign.button_text,
  buttonUrl: campaign.button_url,
  html: campaign.content_type === 'html' ? campaign.body : '',
  design: campaign.design,
  senderId: campaign.sender_id,
  everyone: campaign.to_everyone,
  lists: campaign.lists.map(({ id }) => id)
})

const toContent = (form: Form) => {
  const plain = form.kind === 'plain'

  return {
    subject: form.subject,
    preheader: form.preheader,
    content_type: form.kind,
    body: plain ? form.text : form.html,
    button_text: plain && form.hasButton ? form.buttonText : '',
    button_url: plain && form.hasButton ? form.buttonUrl.trim() : ''
  }
}

const toPayload = (form: Form): OwnCampaignPayload => ({
  // The name is only for the customer, so an email with a subject has one
  name: form.name.trim() || form.subject.trim().slice(0, 200) || 'New campaign',
  ...toContent(form),
  design: form.kind === 'html' ? form.design : null,
  sender_id: form.senderId ?? 0,
  to_everyone: form.everyone,
  lists: form.lists
})

const sorry = (error: any): string => error?.response?.data?.message || 'That didn’t work. Please try again.'

type Props = {
  saved: OwnCampaign | null
  start?: CampaignStart
  options: AutomationOptions
  locale: string

  /** It is on its way, or scheduled */
  onSent: (campaign: OwnCampaign) => void
}

/** Where a customer writes an email campaign */
const CampaignForm = ({ saved, start, options, locale, onSent }: Props) => {
  // States
  const [campaign, setCampaign] = useState(saved)
  const [form, setForm] = useState<Form>(() => (saved ? toForm(saved) : emptyForm(start)))
  const [changed, setChanged] = useState(false)
  const [busy, setBusy] = useState(false)

  const [message, setMessage] = useState<{ good: boolean; text: string } | null>(() =>
    saved?.status_reason ? { good: false, text: `It wasn’t sent at its time. ${saved.status_reason}` } : null
  )

  const [people, setPeople] = useState<number | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const [testing, setTesting] = useState(false)
  const [sending, setSending] = useState<{ people: number; problem: string } | null>(null)

  // Refs
  const messageRef = useRef<HTMLDivElement>(null)

  // Vars
  const sender = options.senders.find(({ id }) => id === form.senderId) ?? options.senders[0]
  const audience = `${form.everyone}-${form.lists.join()}`

  useEffect(() => {
    if (message) messageRef.current?.scrollIntoView({ block: 'center' })
  }, [message])

  // The browser asks before it closes a page with an unsaved email
  useEffect(() => {
    if (!changed) return

    const ask = (event: BeforeUnloadEvent) => event.preventDefault()

    window.addEventListener('beforeunload', ask)

    return () => window.removeEventListener('beforeunload', ask)
  }, [changed])

  useEffect(() => {
    let current = true
    const [everyone, lists] = audience.split('-')

    setPeople(null)

    if (everyone === 'true' || lists) {
      ownCampaignService
        .countAudience(everyone === 'true', lists.split(',').map(Number))
        .then(count => current && setPeople(count))
        .catch(() => {}) // counted again before it goes out
    }

    return () => {
      current = false
    }
  }, [audience])

  const update = (values: Partial<Form>) => {
    setForm(current => ({ ...current, ...values }))
    setChanged(true)
  }

  const store = async () => {
    const payload = toPayload(form)

    const result = campaign
      ? await ownCampaignService.update(campaign.id, payload)
      : await ownCampaignService.create(payload)

    setCampaign(result)
    setForm(current => ({ ...current, name: result.name }))
    setChanged(false)

    // From now on this page is the page of the new campaign, also after a reload
    if (!campaign) window.history.replaceState(null, '', `/${locale}/campaigns/${result.id}`)

    return result
  }

  const run = async (action: () => Promise<string | void>) => {
    setBusy(true)
    setMessage(null)

    try {
      const text = await action()

      if (text) setMessage({ good: true, text })
    } catch (error) {
      setMessage({ good: false, text: sorry(error) })
    } finally {
      setBusy(false)
    }
  }

  const save = () =>
    run(async () => {
      await store()

      return 'Saved. Nobody gets it until you send it.'
    })

  /** Says what is still missing, before the question when to send it */
  const askToSend = () => {
    const missing =
      (!form.subject.trim() && 'Write a subject first.') ||
      (!toContent(form).body.trim() &&
        (form.kind === 'plain' ? 'Write the message first.' : 'Design the email first, or write it as text.')) ||
      (!form.everyone && !form.lists.length && 'Choose who gets this email first.') ||
      (!sender && 'Connect your own domain first, so your emails have an address to come from.')

    if (missing) return setMessage({ good: false, text: missing })

    run(async () => {
      await store()
      setSending({ people: await ownCampaignService.countAudience(form.everyone, form.lists), problem: '' })
    })
  }

  const send = async (at?: Date) => {
    if (!campaign) return

    setBusy(true)

    try {
      onSent(await ownCampaignService.setStatus(campaign.id, at ? 'scheduled' : 'running', at))
    } catch (error) {
      setSending(current => current && { ...current, problem: sorry(error) })
    } finally {
      setBusy(false)
    }
  }

  const sendTest = async (addresses: string[]) => {
    try {
      const { id } = await store()

      await ownCampaignService.test(id, addresses)
      setTesting(false)
      setMessage({ good: true, text: `The test is on its way to ${addresses.join(', ')}.` })
    } catch (error) {
      return sorry(error)
    }
  }

  return (
    <div className='flex flex-col gap-6'>
      <PageHeader
        channel='email'
        title={campaign ? campaign.name : 'New campaign'}
        back={{ label: 'Campaigns', href: `/${locale}/campaigns/list` }}
        status={campaign && <StatusChip status='draft' />}
        actions={
          <>
            <Button variant='outlined' color='secondary' disabled={busy} onClick={save}>
              Save draft
            </Button>
            <Button variant='contained' disabled={busy} onClick={askToSend}>
              Send or schedule
            </Button>
          </>
        }
      />

      <AutomationNotices options={options} locale={locale} forCampaigns />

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
            <AudiencePicker
              lists={options.lists}
              everyone={form.everyone}
              chosen={form.lists}
              people={people}
              onChange={({ everyone = form.everyone, lists = form.lists }) => update({ everyone, lists })}
            />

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

            <TextField
              label='Campaign name'
              value={form.name}
              placeholder={form.subject}
              onChange={event => update({ name: event.target.value })}
              helperText='Only you see this'
              slotProps={{ htmlInput: { maxLength: 200 } }}
            />

            <p className={styles.note}>
              {options.senders.length === 1 && (
                <>
                  Sent from {sender.from_name}, {sender.from_email}.{' '}
                </>
              )}
              Every email has an unsubscribe link at the bottom.
              {!options.lists.length && (
                <>
                  {' '}
                  You have no lists yet. <Link href={`/${locale}/lists`}>Create a list</Link>
                </>
              )}
            </p>
          </div>
        </Panel>

        <Panel title='Email'>
          <div className={styles.fields}>
            <TextField
              label='Subject'
              required
              value={form.subject}
              onChange={event => update({ subject: event.target.value })}
              slotProps={{ htmlInput: { maxLength: 200 } }}
            />
            <TextField
              label='Preview text'
              value={form.preheader}
              onChange={event => update({ preheader: event.target.value })}
              helperText='Shown after the subject in many inboxes. You can leave it empty.'
              slotProps={{ htmlInput: { maxLength: 200 } }}
            />

            <ToggleButtonGroup
              exclusive
              size='small'
              color='primary'
              aria-label='How to make the email'
              value={form.kind}
              onChange={(_, kind: EmailKind | null) => kind && update({ kind })}
            >
              <ToggleButton value='plain'>Write it</ToggleButton>
              <ToggleButton value='html'>Design it</ToggleButton>
            </ToggleButtonGroup>

            {form.kind === 'plain' ? (
              <>
                <TextField
                  label='Message'
                  multiline
                  minRows={9}
                  maxRows={24}
                  value={form.text}
                  onChange={event => update({ text: event.target.value })}
                  helperText='{name} becomes the person’s name. Leave an empty line to start a new paragraph.'
                />

                {form.hasButton ? (
                  <div className={styles.button}>
                    <TextField
                      label='Button text'
                      value={form.buttonText}
                      onChange={event => update({ buttonText: event.target.value })}
                      slotProps={{ htmlInput: { maxLength: 40 } }}
                    />
                    <TextField
                      label='Opens this page'
                      type='url'
                      placeholder='https://'
                      value={form.buttonUrl}
                      onChange={event => update({ buttonUrl: event.target.value })}
                    />
                    <IconButton aria-label='Remove the button' onClick={() => update({ hasButton: false })}>
                      <i className='tabler-x' />
                    </IconButton>
                  </div>
                ) : (
                  <Button
                    className='justify-self-start'
                    startIcon={<i className='tabler-plus' />}
                    onClick={() => update({ hasButton: true })}
                  >
                    Add a button
                  </Button>
                )}
              </>
            ) : (
              <DesignPanel email={{ html: form.html, design: form.design }} onChange={email => update(email)} />
            )}

            <div className='flex flex-wrap gap-3'>
              <Button variant='outlined' color='secondary' onClick={() => setPreviewing(true)}>
                Preview
              </Button>
              <Button variant='outlined' color='secondary' disabled={busy || !sender} onClick={() => setTesting(true)}>
                Send a test
              </Button>
            </div>
          </div>
        </Panel>
      </div>

      {previewing && (
        <EmailPreview
          load={() => ownCampaignService.previewDraft(toContent(form), form.senderId)}
          onClose={() => setPreviewing(false)}
        />
      )}
      {testing && <TestDialog onSend={sendTest} onClose={() => setTesting(false)} />}
      {sending && <SendDialog {...sending} busy={busy} onSend={send} onClose={() => setSending(null)} />}
    </div>
  )
}

export default CampaignForm
