'use client'

// React Imports
import { useState } from 'react'

// Next Imports
import { useParams, useRouter } from 'next/navigation'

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
import TextField from '@mui/material/TextField'

// Type Imports
import type { Template } from '@/types/email'
import type { OwnEmail } from '../campaigns/DragDropEmailEditor'

// Component Imports
import EmptyState from '@components/dashboard/EmptyState'
import LoadError from '@components/dashboard/LoadError'
import PageHeader from '@components/dashboard/PageHeader'
import EmailDesigner from '../campaigns/own/EmailDesigner'
import EmailThumb from '../campaigns/own/EmailThumb'

// Hook Imports
import useLoad from '@/hooks/useLoad'

// Service Imports
import templateService from '@/services/templates'

// Util Imports
import { formatDay } from '@components/dashboard/format'

// Style Imports
import styles from '../campaigns/own/Own.module.css'

/** What is in the designer: a new design, or a template that is changed */
type Work = { id?: number; name: string; email: OwnEmail }

/** The designs a customer keeps to start emails from */
const OwnTemplates = () => {
  // Hooks
  const router = useRouter()
  const { lang } = useParams()
  const locale = String(lang)
  const { data, failed, reload } = useLoad(async () => (await templateService.getAll()).data)

  // States
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [designing, setDesigning] = useState<Work | null>(null)
  const [naming, setNaming] = useState<Work | null>(null)
  const [deleting, setDeleting] = useState<Template | null>(null)

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setProblem('')

    try {
      await action()
    } catch (error: any) {
      setProblem(error?.response?.data?.message || 'That didn’t work. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const open = (id: number) =>
    run(async () => {
      const { data: template } = await templateService.getById(id)

      setDesigning({ id, name: template.name, email: { html: template.body, design: template.design } })
    })

  const store = ({ id, name, email }: Work) =>
    run(async () => {
      const values = { name, type: 'html' as const, body: email.html, design: email.design }

      if (id) await templateService.update(id, values)
      else await templateService.create(values)

      setNaming(null)
      await reload()
    })

  const startNew = () => setDesigning({ name: '', email: { html: '' } })

  return (
    <div className='flex flex-col gap-6'>
      <PageHeader
        channel='email'
        title='Email templates'
        description='Designs you keep to start emails from'
        actions={
          <Button variant='contained' onClick={startNew}>
            Create template
          </Button>
        }
      />

      {problem && (
        <Alert severity='error' onClose={() => setProblem('')}>
          {problem}
        </Alert>
      )}
      {failed && <LoadError onRetry={reload} message='We couldn’t load your templates.' />}

      {!data && !failed && (
        <div className='flex justify-center p-16'>
          <CircularProgress aria-label='Loading' />
        </div>
      )}

      {data && !data.length && (
        <Card>
          <EmptyState
            icon='tabler-template'
            title='No templates yet'
            action={
              <Button variant='contained' onClick={startNew}>
                Create your first template
              </Button>
            }
          >
            Design an email once, with your logo and colours, and start every campaign from it.
          </EmptyState>
        </Card>
      )}

      {data && data.length > 0 && (
        <ul className={styles.templates}>
          {data.map(template => (
            <li key={template.id}>
              <Card className={styles.template}>
                <button
                  type='button'
                  disabled={busy}
                  aria-label={`Change ${template.name}`}
                  onClick={() => open(template.id)}
                >
                  <EmailThumb html={template.body} />
                </button>
                <div className={styles.templateAbout}>
                  <div>
                    <h2 title={template.name}>{template.name}</h2>
                    <p>Changed {formatDay(template.updated_at)}</p>
                  </div>
                  <Button
                    size='small'
                    variant='outlined'
                    onClick={() => router.push(`/${locale}/campaigns/create?template=${template.id}`)}
                  >
                    Use in a campaign
                  </Button>
                  <IconButton
                    size='small'
                    className='mis-auto'
                    aria-label={`Rename ${template.name}`}
                    onClick={() =>
                      run(async () => {
                        const { data: full } = await templateService.getById(template.id)

                        setNaming({ id: full.id, name: full.name, email: { html: full.body, design: full.design } })
                      })
                    }
                  >
                    <i className='tabler-pencil' />
                  </IconButton>
                  <IconButton size='small' aria-label={`Delete ${template.name}`} onClick={() => setDeleting(template)}>
                    <i className='tabler-trash' />
                  </IconButton>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {designing && (
        <EmailDesigner
          email={designing.email}
          onDone={email => {
            const work = { ...designing, email }

            setDesigning(null)
            if (work.id) store(work)
            else setNaming(work)
          }}
          onClose={() => setDesigning(null)}
        />
      )}

      <Dialog open={!!naming} maxWidth='xs' fullWidth aria-labelledby='template-name'>
        <form
          onSubmit={event => {
            event.preventDefault()
            if (naming) store(naming)
          }}
        >
          <DialogTitle id='template-name'>Name this template</DialogTitle>
          <DialogContent className='pbs-2!'>
            <TextField
              autoFocus
              fullWidth
              label='Name'
              value={naming?.name ?? ''}
              onChange={event => setNaming(current => current && { ...current, name: event.target.value })}
              slotProps={{ htmlInput: { maxLength: 200 } }}
            />
            {problem && (
              <Alert severity='error' className='mbs-4'>
                {problem}
              </Alert>
            )}
          </DialogContent>
          <DialogActions>
            <Button color='secondary' disabled={busy} onClick={() => setNaming(null)}>
              {naming?.id ? 'Cancel' : 'Throw it away'}
            </Button>
            <Button type='submit' variant='contained' disabled={busy || !naming?.name.trim()}>
              Save
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog open={!!deleting} onClose={() => setDeleting(null)}>
        <DialogTitle>Delete {deleting?.name}?</DialogTitle>
        <DialogContent>
          <DialogContentText>Campaigns you made from it stay as they are. You can’t undo this.</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button color='secondary' onClick={() => setDeleting(null)}>
            Keep it
          </Button>
          <Button
            color='error'
            variant='contained'
            onClick={() => {
              const id = deleting?.id

              setDeleting(null)
              if (id) {
                run(async () => {
                  await templateService.delete(id)
                  await reload()
                })
              }
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

export default OwnTemplates
