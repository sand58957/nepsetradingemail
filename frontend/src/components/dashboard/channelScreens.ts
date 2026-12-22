// Type Imports
import type { ChannelId } from '@configs/channels'
import type { SetupStep } from './SetupGuide'

/** Every channel except email, which has its own screens because its numbers are different */
export type ContactChannelId = Exclude<ChannelId, 'email'>

export type ChannelCampaign = {
  id: number
  name: string
  status: string
  created_at: string
  total_targets?: number
  sent_count: number
  delivered_count: number
  failed_count: number
  read_count?: number
  credits_used?: number
}

/** What the overview endpoint of every contact channel returns. Some fields exist on one channel only. */
export type ChannelStats = {
  contacts?: { total_contacts: number; opted_in: number; total_campaigns: number }
  messages?: {
    total_sent: number
    total_delivered: number
    total_failed: number
    total_read?: number
    total_credits?: number
  }
  recent_campaigns?: ChannelCampaign[] | null

  // SMS
  credit_balance?: number

  // Phone SMS
  connected?: boolean
  sent_today?: number
  daily_limit?: number
  replies_7d?: number
}

export const descriptions: Record<ContactChannelId, string> = {
  sms: 'Text messages sent through Aakash SMS',
  whatsapp: 'Messages sent from your linked WhatsApp number',
  telegram: 'Messages sent by your Telegram bot',
  messenger: 'Messages sent from your Facebook page',
  'phone-sms': 'Text messages sent from your own Android phone and SIM'
}

const has = (count?: number) => Boolean(count && count > 0)

/** Telegram and Messenger never had a guide, so they are left out */
export const setupGuides: Partial<
  Record<ContactChannelId, { storagePrefix: string; steps: (stats: ChannelStats) => SetupStep[] }>
> = {
  sms: {
    storagePrefix: 'sms_onboarding',
    steps: stats => [
      {
        id: 'connect_sms',
        title: 'Connect Aakash SMS',
        description: 'Add your Aakash SMS account so messages can go out.',
        action: 'Connect',
        href: '/sms/settings'
      },
      {
        id: 'import_contacts',
        title: 'Import contacts',
        description: 'Upload a CSV file or add people one by one.',
        action: 'Import',
        href: '/sms/contacts/import',
        done: has(stats.contacts?.total_contacts)
      },
      {
        id: 'create_group',
        title: 'Create a group',
        description: 'Groups let you message only the people it matters to.',
        action: 'Create group',
        href: '/sms/groups'
      },
      {
        id: 'send_campaign',
        title: 'Send a campaign',
        description: 'Write a message, pick who gets it and send.',
        action: 'Create campaign',
        href: '/sms/campaigns/create'
      }
    ]
  },
  whatsapp: {
    storagePrefix: 'wa_onboarding',
    steps: stats => [
      {
        id: 'connect_whatsapp',

        // Not "Connect your WhatsApp Business API": the settings page this opens warns,
        // correctly, that sending goes through an unofficial client instead.
        title: 'Link a WhatsApp number',
        description:
          'Scan a QR code. Sending uses an unofficial client, not Meta’s Business API, so link a number you can afford to lose.',
        action: 'Link number',
        href: '/whatsapp/settings'
      },
      {
        id: 'import_contacts',
        title: 'Import contacts',
        description: 'Upload a CSV file or add people one by one.',
        action: 'Import',
        href: '/whatsapp/contacts/import',
        done: has(stats.contacts?.total_contacts)
      },
      {
        id: 'create_template',
        title: 'Create a template',
        description: 'Start from the template library or write your own.',
        action: 'Browse templates',
        href: '/whatsapp/templates/library'
      },
      {
        id: 'send_campaign',
        title: 'Send a campaign',
        description: 'Pick a template, choose who gets it and send.',
        action: 'Create campaign',
        href: '/whatsapp/campaigns/create'
      }
    ]
  },
  'phone-sms': {
    storagePrefix: 'phone_sms_onboarding',
    steps: stats => [
      {
        id: 'connect_sms',
        title: 'Connect your phone',
        description: 'Install the SMSGate app on an Android phone and enter its login here.',
        action: 'Connect phone',
        href: '/phone-sms/settings',
        done: stats.connected
      },
      {
        id: 'import_contacts',
        title: 'Import contacts',
        description: 'Upload a CSV file or add people one by one.',
        action: 'Import',
        href: '/phone-sms/contacts/import',
        done: has(stats.contacts?.total_contacts)
      },
      {
        id: 'create_group',
        title: 'Create a group',
        description: 'Groups let you message only the people it matters to.',
        action: 'Create group',
        href: '/phone-sms/groups'
      },
      {
        id: 'send_campaign',
        title: 'Send a campaign',
        description: 'Write a message, pick who gets it and send.',
        action: 'Create campaign',
        href: '/phone-sms/campaigns/create'
      }
    ]
  }
}
