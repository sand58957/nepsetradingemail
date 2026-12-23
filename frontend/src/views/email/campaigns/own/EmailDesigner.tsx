// Next Imports
import dynamic from 'next/dynamic'

// MUI Imports
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'

// Type Imports
import type { OwnEmail } from '../DragDropEmailEditor'

// The designer is large, and most emails don't need it
const DragDropEmailEditor = dynamic(() => import('../DragDropEmailEditor'), {
  ssr: false,
  loading: () => (
    <div className='flex justify-center p-16'>
      <CircularProgress aria-label='Loading' />
    </div>
  )
})

type Props = {
  email: OwnEmail
  onDone: (email: OwnEmail) => void
  onClose: () => void
}

/** The drag-and-drop designer, over the whole screen */
const EmailDesigner = ({ email, onDone, onClose }: Props) => (
  <Dialog
    open
    fullScreen
    slotProps={{ paper: { 'aria-label': 'Email designer' } }}
    onClose={(_, reason) => reason !== 'escapeKeyDown' && onClose()}
  >
    <DragDropEmailEditor own={{ ...email, onDone, onClose }} />
  </Dialog>
)

export default EmailDesigner
