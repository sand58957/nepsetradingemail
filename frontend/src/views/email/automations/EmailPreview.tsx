// MUI Imports
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'

// Type Imports
import type { EmailPreviewData } from '@/services/ownCampaigns'

// Component Imports
import LoadError from '@components/dashboard/LoadError'

// Hook Imports
import useLoad from '@/hooks/useLoad'
import { useMobileBreakpoint } from '@/hooks/useMobileBreakpoint'

// Style Imports
import styles from './Automation.module.css'

/** An email with its sender and subject, laid out by the server */
export const EmailFrame = ({ mail }: { mail: EmailPreviewData }) => (
  <div className={styles.preview}>
    <dl>
      <dt>From</dt>
      <dd>
        {mail.from_name}
        {mail.from_email && <span> {mail.from_email}</span>}
      </dd>
      <dt>Subject</dt>
      <dd>{mail.subject || 'No subject yet'}</dd>
    </dl>
    {/* Only the look of it: the sandbox runs no scripts, and stops links because they ask for a new tab */}
    <iframe
      title='The email'
      sandbox=''
      srcDoc={mail.html.replace(/<head(\s[^>]*)?>/i, head => `${head}<base target="_blank">`)}
    />
  </div>
)

type Props = {
  load: () => Promise<EmailPreviewData>
  onClose: () => void
}

/** The email exactly as a subscriber gets it */
const EmailPreview = ({ load, onClose }: Props) => {
  // Hooks
  const isMobile = useMobileBreakpoint()
  const { data, failed, reload } = useLoad(load)

  return (
    <Dialog open onClose={onClose} maxWidth='md' fullWidth fullScreen={isMobile} aria-labelledby='email-preview'>
      <DialogTitle id='email-preview' className='flex items-center justify-between gap-4'>
        Preview
        <IconButton aria-label='Close' onClick={onClose}>
          <i className='tabler-x' />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        {failed && <LoadError onRetry={reload} message='We couldn’t show this email. Check the button link.' />}
        {!data && !failed && (
          <div className='flex justify-center p-16'>
            <CircularProgress aria-label='Loading' />
          </div>
        )}
        {data && <EmailFrame mail={data} />}
      </DialogContent>
    </Dialog>
  )
}

export default EmailPreview
