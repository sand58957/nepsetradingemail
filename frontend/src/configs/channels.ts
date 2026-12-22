// The channels a customer can send through, and the pages each one has.
// The sidebar, the "New campaign" menu, the search box and the overview pages all read this list.

export type ChannelId = 'email' | 'sms' | 'whatsapp' | 'telegram' | 'messenger' | 'phone-sms'

export type ChannelPage = {
  label: string
  href: string

  /** Start of the addresses this menu entry stands for, when it differs from its own address */
  covers?: string

  /** Global settings: admins only, like the API behind them. */
  adminOnly?: boolean
}

export type Channel = {
  id: ChannelId
  name: string
  icon: string
  home: string
  createHref: string
  createHint: string
  pages: ChannelPage[]
}

const contactChannelPages = (base: string, extra: ChannelPage[] = []): ChannelPage[] => [
  { label: 'Overview', href: base },
  { label: 'Campaigns', href: `${base}/campaigns` },
  { label: 'Contacts', href: `${base}/contacts` },
  { label: 'Groups', href: `${base}/groups` },
  ...extra,
  { label: 'Analytics', href: `${base}/analytics` },
  { label: 'Settings', href: `${base}/settings` }
]

export const channels: Channel[] = [
  {
    id: 'email',
    name: 'Email',
    icon: 'tabler-mail',
    home: '/dashboards/email-marketing',
    createHref: '/campaigns/create',
    createHint: 'Newsletters and offers',
    pages: [
      // Next.js serves this page at the shorter /dashboards
      { label: 'Overview', href: '/dashboards/email-marketing', covers: '/dashboards' },
      { label: 'Campaigns', href: '/campaigns/list', covers: '/campaigns' },
      { label: 'Subscribers', href: '/subscribers/list', covers: '/subscribers' },
      { label: 'Lists', href: '/lists' },
      { label: 'Templates', href: '/templates/list', covers: '/templates' },
      { label: 'Automations', href: '/automations/list', covers: '/automations' },
      { label: 'Media', href: '/media' },
      { label: 'Analytics', href: '/dashboards/analytics' },
      { label: 'Settings', href: '/settings', adminOnly: true }
    ]
  },
  {
    id: 'sms',
    name: 'SMS',
    icon: 'tabler-message',
    home: '/sms',
    createHref: '/sms/campaigns/create',
    createHint: 'Reaches every phone',
    pages: contactChannelPages('/sms')
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    icon: 'tabler-brand-whatsapp',
    home: '/whatsapp',
    createHref: '/whatsapp/campaigns/create',
    createHint: 'From a message template',
    pages: contactChannelPages('/whatsapp', [
      { label: 'Templates', href: '/whatsapp/templates' },
      { label: 'Template library', href: '/whatsapp/templates/library' }
    ])
  },
  {
    id: 'telegram',
    name: 'Telegram',
    icon: 'tabler-brand-telegram',
    home: '/telegram',
    createHref: '/telegram/campaigns/create',
    createHint: 'To people who started your bot',
    pages: contactChannelPages('/telegram')
  },
  {
    id: 'messenger',
    name: 'Messenger',
    icon: 'tabler-brand-messenger',
    home: '/messenger',
    createHref: '/messenger/campaigns/create',
    createHint: 'To people who messaged your page',
    pages: contactChannelPages('/messenger')
  },
  {
    id: 'phone-sms',
    name: 'Phone SMS',
    icon: 'tabler-device-mobile-message',
    home: '/phone-sms',
    createHref: '/phone-sms/campaigns/create',
    createHint: 'From your own SIM',
    pages: contactChannelPages('/phone-sms', [{ label: 'Inbox', href: '/phone-sms/inbox' }])
  }
]

export const getChannel = (id: ChannelId) => channels.find(channel => channel.id === id) as Channel
