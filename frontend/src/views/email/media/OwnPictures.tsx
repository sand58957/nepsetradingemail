'use client'

// React Imports
import { useRef, useState } from 'react'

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

// Type Imports
import type { MediaItem } from '@/types/email'

// Component Imports
import EmptyState from '@components/dashboard/EmptyState'
import LoadError from '@components/dashboard/LoadError'
import PageHeader from '@components/dashboard/PageHeader'

// Hook Imports
import useLoad from '@/hooks/useLoad'

// Service Imports
import mediaService from '@/services/media'

// Util Imports
import { formatDay } from '@components/dashboard/format'
import shrinkPicture from '@/utils/shrinkPicture'

// Style Imports
import styles from './OwnPictures.module.css'

type Props = {
  /** Set when somebody chooses a picture for an email, instead of looking after all of them */
  onPick?: (picture: MediaItem) => void
}

/** The pictures a customer uses in emails */
const OwnPictures = ({ onPick }: Props) => {
  // States
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [copied, setCopied] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<MediaItem | null>(null)

  // Refs
  const inputRef = useRef<HTMLInputElement>(null)

  // Hooks
  const { data, setData, failed, reload } = useLoad(async () => (await mediaService.getAll()).data.results)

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

  const upload = (files: File[]) =>
    run(async () => {
      for (const file of files) {
        const { data: picture } = await mediaService.upload(await shrinkPicture(file))

        setData(current => [picture, ...(current ?? [])])
      }
    })

  const remove = (picture: MediaItem) =>
    run(async () => {
      await mediaService.delete(picture.id)
      setData(current => (current ?? []).filter(({ id }) => id !== picture.id))
    })

  const copy = (picture: MediaItem) =>
    run(async () => {
      await navigator.clipboard.writeText(picture.url)
      setCopied(picture.id)
      setTimeout(() => setCopied(null), 2000)
    })

  const uploadButton = (
    <Button
      variant='contained'
      disabled={busy}
      startIcon={busy ? <CircularProgress size={16} color='inherit' /> : <i className='tabler-upload' />}
      onClick={() => inputRef.current?.click()}
    >
      Upload pictures
    </Button>
  )

  return (
    <div className='flex flex-col gap-6'>
      {onPick ? (
        <div>{uploadButton}</div>
      ) : (
        <PageHeader
          channel='email'
          title='Media'
          description='Pictures for your emails. Large photos are made smaller, so they open fast'
          actions={uploadButton}
        />
      )}

      <input
        ref={inputRef}
        type='file'
        accept='image/jpeg,image/png,image/gif,image/webp'
        multiple
        hidden
        aria-label='Choose pictures to upload'
        onChange={event => {
          upload([...(event.target.files ?? [])])
          event.target.value = ''
        }}
      />

      {problem && (
        <Alert severity='error' onClose={() => setProblem('')}>
          {problem}
        </Alert>
      )}
      {failed && <LoadError onRetry={reload} message='We couldn’t load your pictures.' />}

      {!data && !failed && (
        <div className='flex justify-center p-16'>
          <CircularProgress aria-label='Loading' />
        </div>
      )}

      {data && !data.length && (
        <Card>
          <EmptyState icon='tabler-photo' title='No pictures yet'>
            Upload your logo or product photos once, then use them in every email. JPG, PNG, GIF or WebP, up to 5 MB
            each.
          </EmptyState>
        </Card>
      )}

      {data && data.length > 0 && (
        <ul className={styles.grid}>
          {data.map(picture => (
            <li key={picture.id}>
              <Card className={styles.card}>
                {onPick ? (
                  <button type='button' className={styles.picture} onClick={() => onPick(picture)}>
                    <img src={picture.url} alt={`Use ${picture.filename}`} loading='lazy' />
                  </button>
                ) : (
                  <a className={styles.picture} href={picture.url} target='_blank' rel='noopener noreferrer'>
                    <img src={picture.url} alt={`Open ${picture.filename}`} loading='lazy' />
                  </a>
                )}
                <div className={styles.about}>
                  <div>
                    <strong title={picture.filename}>{picture.filename}</strong>
                    <span>
                      {picture.meta?.width
                        ? `${picture.meta.width} × ${picture.meta.height}`
                        : formatDay(picture.created_at)}
                    </span>
                  </div>
                  {!onPick && (
                    <>
                      <IconButton
                        size='small'
                        aria-label={copied === picture.id ? 'Link copied' : `Copy the link of ${picture.filename}`}
                        onClick={() => copy(picture)}
                      >
                        <i className={copied === picture.id ? 'tabler-check' : 'tabler-link'} />
                      </IconButton>
                      <IconButton
                        size='small'
                        aria-label={`Delete ${picture.filename}`}
                        onClick={() => setDeleting(picture)}
                      >
                        <i className='tabler-trash' />
                      </IconButton>
                    </>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!deleting} onClose={() => setDeleting(null)}>
        <DialogTitle>Delete this picture?</DialogTitle>
        <DialogContent>
          <DialogContentText className='[overflow-wrap:anywhere]'>
            {deleting?.filename} goes for good. You can’t undo this.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button color='secondary' onClick={() => setDeleting(null)}>
            Keep it
          </Button>
          <Button
            color='error'
            variant='contained'
            onClick={() => {
              if (deleting) remove(deleting)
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

export default OwnPictures
