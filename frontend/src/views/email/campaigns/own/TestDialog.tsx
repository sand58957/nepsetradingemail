// React Imports
import { useState } from 'react'

// MUI Imports
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import TextField from '@mui/material/TextField'

// Third-party Imports
import { useSession } from 'next-auth/react'

// Style Imports
import styles from '../../automations/Automation.module.css'

type Props = {
  /** Says what went wrong, or nothing */
  onSend: (addresses: string[]) => Promise<string | void>
  onClose: () => void
}

/** Sends the email to a few addresses, to look at it in a real inbox */
const TestDialog = ({ onSend, onClose }: Props) => {
  // Hooks
  const { data: session } = useSession()

  // States
  const [typed, setTyped] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  // Vars
  const text = typed ?? session?.user?.email ?? ''
  const addresses = text.split(/[\s,;]+/).filter(Boolean)

  const send = async () => {
    setBusy(true)
    setProblem((await onSend(addresses)) || '')
    setBusy(false)
  }

  return (
    <Dialog open onClose={busy ? undefined : onClose} maxWidth='xs' fullWidth aria-labelledby='test-email'>
      <form
        onSubmit={event => {
          event.preventDefault()
          send()
        }}
      >
        <DialogTitle id='test-email'>Send a test</DialogTitle>
        <DialogContent className={styles.fields}>
          <TextField
            autoFocus
            label='To'
            value={text}
            onChange={event => setTyped(event.target.value)}
            helperText='Up to 5 addresses, with a comma between them. Each test counts as an email of your plan.'
            slotProps={{ htmlInput: { inputMode: 'email', autoCapitalize: 'none' } }}
          />
          {problem && <Alert severity='error'>{problem}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button color='secondary' disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button type='submit' variant='contained' disabled={busy || !addresses.length}>
            Send test
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default TestDialog
