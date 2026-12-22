// Config Imports
import { channels } from '@configs/channels'

type SearchData = {
  id: string
  name: string
  url: string
  excludeLang?: boolean
  icon: string
  section: string
  shortcut?: string
}

const pageIcons: Record<string, string> = {
  Overview: 'tabler-chart-pie-2',
  Campaigns: 'tabler-send',
  Contacts: 'tabler-address-book',
  Subscribers: 'tabler-users',
  Groups: 'tabler-users-group',
  Lists: 'tabler-list',
  Templates: 'tabler-template',
  'Template library': 'tabler-template',
  Automations: 'tabler-robot',
  Media: 'tabler-photo',
  Inbox: 'tabler-inbox',
  Analytics: 'tabler-chart-bar',
  Settings: 'tabler-settings'
}

// Every page a customer can open, taken from the same list as the sidebar.
// Admin-only pages are left out: they are one click away in an admin's own menu.
const data: SearchData[] = [
  ...channels.flatMap(channel => [
    {
      id: `${channel.id}-new`,
      name: `New ${channel.name} campaign`,
      url: channel.createHref,
      icon: 'tabler-plus',
      section: channel.name
    },
    ...channel.pages
      .filter(page => !page.adminOnly)
      .map(page => ({
        id: page.href,
        name: `${channel.name} ${page.label.toLowerCase()}`,
        url: page.href,
        icon: pageIcons[page.label] ?? 'tabler-file',
        section: channel.name
      }))
  ]),
  {
    id: 'import-subscribers',
    name: 'Import subscribers',
    url: '/subscribers/import',
    icon: 'tabler-upload',
    section: 'Email'
  },
  { id: 'profile', name: 'My profile', url: '/pages/user-profile', icon: 'tabler-user', section: 'Account' },
  {
    id: 'switch-account',
    name: 'Switch account',
    url: '/choose-account',
    icon: 'tabler-switch-horizontal',
    section: 'Account'
  },
  { id: 'api-keys', name: 'API keys', url: '/api-keys', icon: 'tabler-key', section: 'Account' }
]

export default data
