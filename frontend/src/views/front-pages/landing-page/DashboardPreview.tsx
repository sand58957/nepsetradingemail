// React Imports
import { useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

// Third-party Imports
import classnames from 'classnames'

// Data Imports
import { channels } from '@/data/landingChannels'
import type { ChannelId } from '@/data/landingChannels'

// Styles Imports
import styles from './product.module.css'

type Row = {
  name: string
  status: 'Finished' | 'Running' | 'Sent' | 'Scheduled'
  values: [number, number, number]
  date: string
}

type Screen = {
  section: string
  menu: string[]
  stats: { label: string; value: string }[]
  columns: [string, string, string]
  rows: Row[]
}

// One made-up shop, shown with the same menus, stat cards and columns as the real
// dashboard. Rates are worked out from the rows, so keep them in step.
const screens: Record<ChannelId, Screen> = {
  email: {
    section: 'Email Marketing',
    menu: ['Subscribers', 'Campaigns', 'Automations', 'Analytics'],
    stats: [
      { label: 'Total subscribers', value: '2,480' },
      { label: 'Campaigns', value: '14' },
      { label: 'Open rate', value: '40.2%' },
      { label: 'Mailing lists', value: '6' }
    ],
    columns: ['Sent', 'Views', 'Clicks'],
    rows: [
      { name: 'Dashain collection', status: 'Finished', values: [2468, 1061, 214], date: 'Oct 8' },
      { name: 'Tihar gift guide', status: 'Finished', values: [2391, 987, 176], date: 'Nov 2' },
      { name: 'Winter jackets', status: 'Running', values: [1240, 402, 88], date: 'Nov 29' },
      { name: 'New Year sale', status: 'Scheduled', values: [0, 0, 0], date: 'Dec 28' }
    ]
  },
  telegram: {
    section: 'Telegram',
    menu: ['Contacts', 'Groups', 'Campaigns', 'Analytics'],
    stats: [
      { label: 'Total contacts', value: '1,120' },
      { label: 'Total campaigns', value: '31' },
      { label: 'Messages sent', value: '32,480' }
    ],
    columns: ['Sent', 'Delivered', 'Failed'],
    rows: [
      { name: 'Weekend deals', status: 'Sent', values: [1120, 1118, 2], date: 'Dec 18' },
      { name: 'New arrivals', status: 'Sent', values: [1112, 1109, 3], date: 'Dec 11' },
      { name: 'Members’ preview', status: 'Sent', values: [340, 340, 0], date: 'Dec 4' }
    ]
  },
  whatsapp: {
    section: 'WhatsApp',
    menu: ['Contacts', 'Groups', 'Campaigns', 'Templates'],
    stats: [
      { label: 'Total contacts', value: '640' },
      { label: 'Messages sent', value: '1,398' },
      { label: 'Delivery rate', value: '97.4%' },
      { label: 'Read rate', value: '83.1%' }
    ],
    columns: ['Sent', 'Delivered', 'Read'],
    rows: [
      { name: 'Winter jackets', status: 'Sent', values: [628, 611, 507], date: 'Nov 29' },
      { name: 'Tihar opening hours', status: 'Sent', values: [612, 597, 498], date: 'Nov 5' },
      { name: 'Order ready to collect', status: 'Sent', values: [158, 154, 127], date: 'Oct 30' }
    ]
  },
  sms: {
    section: 'SMS',
    menu: ['Contacts', 'Groups', 'Campaigns', 'Analytics'],
    stats: [
      { label: 'Credit balance', value: '4,250' },
      { label: 'Total contacts', value: '1,930' },
      { label: 'Total campaigns', value: '9' },
      { label: 'Messages sent', value: '8,412' }
    ],
    columns: ['Sent', 'Delivered', 'Failed'],
    rows: [
      { name: 'Dashain opening hours', status: 'Sent', values: [1930, 1874, 56], date: 'Oct 10' },
      { name: 'Clearance weekend', status: 'Sent', values: [1902, 1851, 51], date: 'Nov 20' },
      { name: 'New Year sale', status: 'Scheduled', values: [0, 0, 0], date: 'Dec 28' }
    ]
  },
  messenger: {
    section: 'Messenger',
    menu: ['Contacts', 'Groups', 'Campaigns', 'Analytics'],
    stats: [
      { label: 'Total contacts', value: '412' },
      { label: 'Total campaigns', value: '7' },
      { label: 'Messages sent', value: '2,310' }
    ],
    columns: ['Sent', 'Delivered', 'Failed'],
    rows: [
      { name: 'Size 40 back in stock', status: 'Sent', values: [96, 95, 1], date: 'Dec 15' },
      { name: 'Festival opening hours', status: 'Sent', values: [408, 402, 6], date: 'Oct 10' },
      { name: 'New arrivals', status: 'Sent', values: [398, 391, 7], date: 'Sep 24' }
    ]
  }
}

const count = (value: number) => (value > 0 ? value.toLocaleString('en-US') : '–')

const DashboardPreview = () => {
  // States
  const [active, setActive] = useState(0)

  // Refs
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  const channel = channels[active]
  const screen = screens[channel.id]

  const charted = screen.rows.filter(row => row.values[0] > 0)
  const highest = Math.max(...charted.map(row => row.values[0]))

  const handleKeyDown = (event: KeyboardEvent) => {
    const last = channels.length - 1
    const forward = active === last ? 0 : active + 1
    const back = active === 0 ? last : active - 1

    const next = {
      ArrowDown: forward,
      ArrowRight: forward,
      ArrowUp: back,
      ArrowLeft: back,
      Home: 0,
      End: last
    }[event.key]

    if (next === undefined) return

    event.preventDefault()
    setActive(next)
    tabs.current[next]?.focus()
  }

  return (
    <figure className={styles.windowFigure}>
      <div className={styles.window}>
        <div className={styles.side}>
          <div
            role='tablist'
            aria-label='Dashboard example by channel'
            className={styles.sideTabs}
            onKeyDown={handleKeyDown}
          >
            {channels.map((item, index) => (
              <button
                key={item.id}
                ref={node => {
                  tabs.current[index] = node
                }}
                type='button'
                role='tab'
                id={`dashboard-tab-${item.id}`}
                aria-selected={index === active}
                aria-controls='dashboard-panel'
                tabIndex={index === active ? 0 : -1}
                onClick={() => setActive(index)}
                className={classnames(styles.sideTab, { [styles.sideTabActive]: index === active })}
              >
                <i className={item.icon} data-channel={item.id} aria-hidden='true' />
                {screens[item.id].section}
              </button>
            ))}
          </div>
          <ul className={styles.sideMenu} aria-label={`${screen.section} menu`}>
            {screen.menu.map(item => (
              <li key={item} data-current={item === 'Campaigns' || undefined}>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div
          role='tabpanel'
          id='dashboard-panel'
          aria-labelledby={`dashboard-tab-${channel.id}`}
          tabIndex={0}
          className={styles.screen}
        >
          <dl className={styles.stats}>
            {screen.stats.map(stat => (
              <div key={stat.label}>
                <dt>{stat.label}</dt>
                <dd>{stat.value}</dd>
              </div>
            ))}
          </dl>

          <div className={styles.chartCard}>
            <div className={styles.chartHead}>
              <p className={styles.cardTitle}>Campaign performance</p>
              <ul>
                {screen.columns.slice(0, 2).map(column => (
                  <li key={column}>{column}</li>
                ))}
              </ul>
            </div>
            <div className={styles.chart} aria-hidden='true'>
              {charted.map(row => (
                <div key={row.name}>
                  <span style={{ blockSize: `${(row.values[0] / highest) * 100}%` }} />
                  <span style={{ blockSize: `${(row.values[1] / highest) * 100}%` }} />
                </div>
              ))}
            </div>
            <div className={styles.chartNames} aria-hidden='true'>
              {charted.map(row => (
                <span key={row.name}>{row.name}</span>
              ))}
            </div>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption className={styles.cardTitle}>Recent campaigns</caption>
              <thead>
                <tr>
                  <th scope='col'>Campaign</th>
                  <th scope='col'>Status</th>
                  {screen.columns.map(column => (
                    <th key={column} scope='col'>
                      {column}
                    </th>
                  ))}
                  <th scope='col'>Date</th>
                </tr>
              </thead>
              <tbody>
                {screen.rows.map(row => (
                  <tr key={row.name}>
                    <th scope='row'>{row.name}</th>
                    <td>
                      <span className={styles.status} data-status={row.status}>
                        {row.status}
                      </span>
                    </td>
                    {row.values.map((value, index) => (
                      <td key={screen.columns[index]}>{count(value)}</td>
                    ))}
                    <td>{row.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <figcaption className={styles.windowNote}>
        Example data for a made-up shop, simplified from the dashboard. Choose a channel to switch screens.
      </figcaption>
    </figure>
  )
}

export default DashboardPreview
