// MUI Imports
import Chip from '@mui/material/Chip'
import type { ChipProps } from '@mui/material/Chip'

// Email campaigns say "finished" where the other channels say "sent"
const colors: Record<string, ChipProps['color']> = {
  draft: 'default',
  scheduled: 'info',
  sending: 'primary',
  running: 'primary',
  sent: 'success',
  finished: 'success',
  paused: 'warning',
  cancelled: 'default',
  failed: 'error'
}

const StatusChip = ({ status }: { status?: string }) => (
  <Chip
    size='small'
    variant='tonal'
    color={colors[status ?? ''] ?? 'default'}
    label={status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown'}
  />
)

export default StatusChip
