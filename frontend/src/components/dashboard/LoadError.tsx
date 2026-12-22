// MUI Imports
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'

type Props = {
  onRetry: () => void
  message?: string
}

const LoadError = ({ onRetry, message = 'We couldn’t reach the server, so the numbers below are missing.' }: Props) => (
  <Alert
    severity='error'
    action={
      <Button color='inherit' size='small' onClick={onRetry}>
        Try again
      </Button>
    }
  >
    {message}
  </Alert>
)

export default LoadError
