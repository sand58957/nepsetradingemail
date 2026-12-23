// React Imports
import { useRef, useState } from 'react'

// MUI Imports
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'

// Type Imports
import type { OwnEmail } from '../DragDropEmailEditor'

// Component Imports
import EmptyState from '@components/dashboard/EmptyState'
import LoadError from '@components/dashboard/LoadError'
import EmailDesigner from './EmailDesigner'
import EmailThumb from './EmailThumb'

// Hook Imports
import useLoad from '@/hooks/useLoad'
import { useMobileBreakpoint } from '@/hooks/useMobileBreakpoint'

// Service Imports
import templateService from '@/services/templates'

// Util Imports
import { formatDay } from '@components/dashboard/format'
import readEmailFile, { NoEmailInZip } from '@/utils/readEmailFile'

// Style Imports
import styles from './Own.module.css'

type PickerProps = {
  onPick: (id: number) => void
  onClose: () => void
}

const TemplatePicker = ({ onPick, onClose }: PickerProps) => {
  // Hooks
  const isMobile = useMobileBreakpoint()
  const { data, failed, reload } = useLoad(async () => (await templateService.getAll()).data)

  return (
    <Dialog open onClose={onClose} maxWidth='md' fullWidth fullScreen={isMobile} aria-labelledby='pick-template'>
      <DialogTitle id='pick-template' className='flex items-center justify-between gap-4'>
        Your templates
        <IconButton aria-label='Close' onClick={onClose}>
          <i className='tabler-x' />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        {failed && <LoadError onRetry={reload} message='We couldn’t load your templates.' />}
        {!data && !failed && (
          <div className='flex justify-center p-16'>
            <CircularProgress aria-label='Loading' />
          </div>
        )}
        {data && !data.length && (
          <EmptyState icon='tabler-template' title='No templates yet'>
            In the designer you can keep any email as a template. You then find it here.
          </EmptyState>
        )}
        {data && data.length > 0 && (
          <ul className={styles.templates}>
            {data.map(template => (
              <li key={template.id}>
                <Card variant='outlined' className={styles.template}>
                  <button type='button' aria-label={`Use ${template.name}`} onClick={() => onPick(template.id)}>
                    <EmailThumb html={template.body} />
                  </button>
                  <div className={styles.templateAbout}>
                    <div>
                      <h3>{template.name}</h3>
                      <p>{formatDay(template.updated_at)}</p>
                    </div>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}

type Props = {
  email: OwnEmail
  onChange: (email: OwnEmail) => void
}

/** A designed email inside the campaign form: how it looks, and the ways to change it */
const DesignPanel = ({ email, onChange }: Props) => {
  // States
  const [last, setLast] = useState<OwnEmail | null>(null)
  const [designing, setDesigning] = useState<OwnEmail | null>(null)
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')

  // Refs
  const fileRef = useRef<HTMLInputElement>(null)

  /** Another design in place of this one, which can be brought back */
  const replace = (next: OwnEmail) => {
    if (email.html) setLast(email)
    onChange(next)
  }

  const run = async (text: string, action: () => Promise<OwnEmail>, sorry: string) => {
    setBusy(text)
    setProblem('')

    try {
      replace(await action())
    } catch (error) {
      setProblem(error instanceof NoEmailInZip ? 'There is no .html file in this ZIP.' : sorry)
    } finally {
      setBusy('')
    }
  }

  const takeTemplate = (id: number) => {
    setPicking(false)
    run(
      'Loading the template…',
      async () => {
        const { data } = await templateService.getById(id)

        return { html: data.body, design: data.design }
      },
      'We couldn’t load this template. Please try again.'
    )
  }

  const takeFile = (file?: File) => {
    if (!file) return

    run(
      'Reading the file…',
      async () => ({ html: await readEmailFile(file, templateService.uploadMedia, setBusy) }),
      'We couldn’t read this file. Use an .html file, or a .zip with the page and its pictures.'
    )
  }

  return (
    <div className={styles.designed}>
      {problem && (
        <Alert severity='error' onClose={() => setProblem('')}>
          {problem}
        </Alert>
      )}

      {email.html ? (
        <>
          <EmailThumb html={email.html} />
          <div className={styles.choices}>
            <Button variant='outlined' disabled={!!busy} onClick={() => setDesigning(email)}>
              Change the design
            </Button>
            <Button color='secondary' disabled={!!busy} onClick={() => setPicking(true)}>
              Use a template instead
            </Button>
            <Button color='secondary' disabled={!!busy} onClick={() => replace({ html: '' })}>
              Start again
            </Button>
          </div>
        </>
      ) : (
        <div className={styles.starts}>
          <button type='button' disabled={!!busy} onClick={() => setDesigning({ html: '' })}>
            <i className='tabler-layout-grid-add' aria-hidden='true' />
            <strong>Empty page</strong>
            <span>Drag in texts, pictures and buttons</span>
          </button>
          <button type='button' disabled={!!busy} onClick={() => setPicking(true)}>
            <i className='tabler-template' aria-hidden='true' />
            <strong>My templates</strong>
            <span>Start from a design you kept</span>
          </button>
          <button type='button' disabled={!!busy} onClick={() => fileRef.current?.click()}>
            <i className='tabler-file-upload' aria-hidden='true' />
            <strong>Upload a file</strong>
            <span>An .html page, or a .zip with its pictures</span>
          </button>
        </div>
      )}

      {last && last !== email && (
        <Button
          color='secondary'
          className='justify-self-start'
          startIcon={<i className='tabler-arrow-back-up' />}
          onClick={() => {
            onChange(last)
            setLast(null)
          }}
        >
          Bring the last design back
        </Button>
      )}

      {busy && (
        <p role='status' className='flex items-center gap-3'>
          <CircularProgress size={18} /> {busy}
        </p>
      )}

      <input
        ref={fileRef}
        type='file'
        accept='.html,.htm,.zip'
        hidden
        aria-label='Choose an email file'
        onChange={event => {
          takeFile(event.target.files?.[0])
          event.target.value = ''
        }}
      />

      {picking && <TemplatePicker onPick={takeTemplate} onClose={() => setPicking(false)} />}

      {designing && (
        <EmailDesigner
          email={designing}
          onDone={done => {
            setDesigning(null)
            onChange(done)
          }}
          onClose={() => setDesigning(null)}
        />
      )}
    </div>
  )
}

export default DesignPanel
