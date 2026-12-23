// MUI Imports
import Checkbox from '@mui/material/Checkbox'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormLabel from '@mui/material/FormLabel'
import MenuItem from '@mui/material/MenuItem'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import TextField from '@mui/material/TextField'

// Type Imports
import type { AutomationOptions } from '@/services/automation'

// Util Imports
import { formatCount } from '@components/dashboard/format'

// Style Imports
import styles from '../../automations/Automation.module.css'

type Props = {
  lists: AutomationOptions['lists']
  everyone: boolean
  chosen: number[]

  /** null while it is being counted */
  people: number | null
  onChange: (values: { everyone?: boolean; lists?: number[] }) => void
}

export const peopleText = (people: number) => `${formatCount(people)} ${people === 1 ? 'person' : 'people'}`

/** Everyone, or the people on some lists */
const AudiencePicker = ({ lists, everyone, chosen, people, onChange }: Props) => (
  <div className={styles.fields}>
    <FormControl>
      <FormLabel id='campaign-audience'>Who gets it</FormLabel>
      <RadioGroup
        aria-labelledby='campaign-audience'
        value={everyone ? 'everyone' : 'lists'}
        onChange={event => onChange({ everyone: event.target.value === 'everyone' })}
      >
        <FormControlLabel value='lists' control={<Radio />} label='People on lists I choose' />
        <FormControlLabel value='everyone' control={<Radio />} label='All my subscribers' />
      </RadioGroup>
    </FormControl>

    {!everyone && (
      <TextField
        select
        label='Lists'
        value={chosen}
        disabled={!lists.length}
        helperText={lists.length ? undefined : 'You have no lists yet'}
        onChange={event => onChange({ lists: event.target.value as unknown as number[] })}
        slotProps={{
          select: {
            multiple: true,
            renderValue: () =>
              lists
                .filter(({ id }) => chosen.includes(id))
                .map(({ name }) => name)
                .join(', ')
          }
        }}
      >
        {lists.map(({ id, name, subscriber_count: count }) => (
          <MenuItem key={id} value={id}>
            <Checkbox checked={chosen.includes(id)} tabIndex={-1} disableRipple />
            <span className='grow whitespace-normal'>{name}</span>
            <span className='mis-4 text-textSecondary'>{formatCount(count)}</span>
          </MenuItem>
        ))}
      </TextField>
    )}

    {(everyone || chosen.length > 0) && (
      <p className={styles.note} aria-live='polite'>
        {people === null ? 'Counting…' : `Goes to ${peopleText(people)}. `}
        {people !== null && 'Whoever unsubscribed is left out, and nobody gets it twice.'}
      </p>
    )}
  </div>
)

export default AudiencePicker
