// The five channels, in the order the plans add them. Every channel visual on the
// homepage reads from here. `plan` is the first plan that includes the channel and
// must match /api/public/plan-limits.

export type ChannelId = 'email' | 'telegram' | 'whatsapp' | 'sms' | 'messenger'

export type LandingChannel = {
  id: ChannelId
  name: string
  icon: string
  description: string
  sendsThrough: string
  plan: string
}

export const channels: LandingChannel[] = [
  {
    id: 'email',
    name: 'Email',
    icon: 'tabler-mail',
    description: 'Design campaigns with drag-and-drop templates, then track opens, clicks and deliveries.',
    sendsThrough: 'Built in',
    plan: 'Free'
  },
  {
    id: 'telegram',
    name: 'Telegram',
    icon: 'tabler-brand-telegram',
    description: 'People subscribe through your bot. Send alerts to everyone, or only to the groups you choose.',
    sendsThrough: 'Your Telegram bot',
    plan: 'Free'
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    icon: 'tabler-brand-whatsapp',
    description: 'Send campaigns from your own WhatsApp number. This is not Meta’s official Business API.',
    sendsThrough: 'A number you link by QR code',
    plan: 'Growing Business'
  },
  {
    id: 'sms',
    name: 'SMS',
    icon: 'tabler-message-2',
    description: 'Schedule bulk SMS campaigns and see the status of every message.',
    sendsThrough: 'Your Aakash SMS account',
    plan: 'Advanced'
  },
  {
    id: 'messenger',
    name: 'Messenger',
    icon: 'tabler-brand-messenger',
    description: 'Message the people who are in touch with your business on Facebook.',
    sendsThrough: 'Your Facebook Page',
    plan: 'Advanced'
  }
]

export const channelById = Object.fromEntries(channels.map(channel => [channel.id, channel])) as Record<
  ChannelId,
  LandingChannel
>
