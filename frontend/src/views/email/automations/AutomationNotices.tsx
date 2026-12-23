// Next Imports
import Link from 'next/link'

// MUI Imports
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'

// Type Imports
import type { AutomationOptions } from '@/services/automation'

// Util Imports
import { formatCount, formatDay } from '@components/dashboard/format'

type Props = {
  options: AutomationOptions
  locale: string

  /** Automations carry on by themselves next month, campaigns when somebody sends them */
  forCampaigns?: boolean
}

/** What keeps the account's emails from going out, and how to put it right */
const AutomationNotices = ({ options, locale, forCampaigns }: Props) => {
  if (options.uses_shared_lists) {
    return (
      <Alert severity='info'>
        Automations send to the subscribers of a customer account. People on the shared lists that admins see don’t
        start one.
      </Alert>
    )
  }

  if (!options.senders.length) {
    return (
      <Alert
        severity='warning'
        action={
          <Button component={Link} href={`/${locale}/settings?tab=domains`} color='inherit' size='small'>
            Connect domain
          </Button>
        }
      >
        Connect your own domain first, so your emails have an address to come from. You can write your emails already.
      </Alert>
    )
  }

  if (options.monthly_limit >= 0 && options.monthly_used >= options.monthly_limit) {
    return (
      <Alert severity='warning'>
        You have used all {formatCount(options.monthly_limit)} emails of your plan this month.{' '}
        {forCampaigns ? 'You can send again' : 'Emails that are waiting go out'} from {formatDay(options.renews_at)}.
      </Alert>
    )
  }

  return null
}

export default AutomationNotices
