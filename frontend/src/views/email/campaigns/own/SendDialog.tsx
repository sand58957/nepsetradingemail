// React Imports
import { useState } from 'react'

// MUI Imports
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import TextField from '@mui/material/TextField'

// Component Imports
import { peopleText } from './AudiencePicker'

// Style Imports
import styles from '../../automations/Automation.module.css'

type Props = {
  people: number
  busy: boolean
  problem: string

  /** Without a time it goes out now */
  onSend: (at?: Date) => void
  onClose: () => void
}

/** A time as the date field writes it, in the clock of this computer */
const fieldTime = (date: Date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)

/** Tomorrow at ten in the morning */
const tomorrow = () => {
  const date = new Date()

  date.setDate(date.getDate() + 1)
  date.setHours(10, 0, 0, 0)

  return fieldTime(date)
}

/** The last question before an email goes out: now, or at a time */
const SendDialog = ({ people, busy, problem, onSend, onClose }: Props) => {
  // States
  const [later, setLater] = useState(false)
  const [time, setTime] = useState(tomorrow)

  return (
    <Dialog open onClose={busy ? undefined : onClose} maxWidth='xs' fullWidth aria-labelledby='send-campaign'>
      <DialogTitle id='send-campaign'>When should it go out?</DialogTitle>
      <DialogContent className={styles.fields}>
        <RadioGroup
          aria-labelledby='send-campaign'
          value={later ? 'later' : 'now'}
          onChange={event => setLater(event.target.value === 'later')}
        >
          <FormControlLabel value='now' control={<Radio />} label='Right now' />
          <FormControlLabel value='later' control={<Radio />} label='At a time I choose' />
        </RadioGroup>

        {later && (
          <TextField
            type='datetime-local'
            label='Date and time'
            value={time}
            onChange={event => setTime(event.target.value)}
            helperText='Goes to everyone who is on the list at that time'
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: fieldTime(new Date()) } }}
          />
        )}

        {!later && (
          <p className={styles.note}>
            It goes to {peopleText(people)}. You can stop it while it is sending, but emails that are out can’t be
            called back.
          </p>
        )}

        {problem && <Alert severity='error'>{problem}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button color='secondary' disabled={busy} onClick={onClose}>
          Not yet
        </Button>
        <Button
          variant='contained'
          disabled={busy || (later && !time)}
          onClick={() => onSend(later ? new Date(time) : undefined)}
        >
          {later ? 'Schedule it' : `Send to ${peopleText(people)}`}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default SendDialog
