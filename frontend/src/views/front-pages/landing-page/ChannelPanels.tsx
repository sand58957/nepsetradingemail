// React Imports
import type { ReactNode } from 'react'

// Image Imports
import mountainsAvif from '@assets/images/landing/hero-day-phone.avif'
import mountainsWebp from '@assets/images/landing/hero-day-phone.webp'

// Data Imports
import { channels } from '@/data/landingChannels'
import type { ChannelId } from '@/data/landingChannels'

// Styles Imports
import styles from './product.module.css'

// The names of real blocks in the email editor
const emailBlocks = [
  { name: 'Title', icon: 'tabler-typography' },
  { name: 'Text', icon: 'tabler-align-left' },
  { name: 'Image', icon: 'tabler-photo' },
  { name: 'Button', icon: 'tabler-square-plus' },
  { name: 'Two buttons', icon: 'tabler-columns' },
  { name: 'Table', icon: 'tabler-table' }
]

const smsStatuses = [
  { phone: '98•••••210', network: 'NTC', status: 'Delivered' },
  { phone: '98•••••847', network: 'Ncell', status: 'Delivered' },
  { phone: '97•••••335', network: 'Ncell', status: 'Sent' },
  { phone: '98•••••062', network: 'NTC', status: 'Queued' }
]

// Looks like a QR code but encodes nothing: three finder squares and a fixed scatter
const SIZE = 25

const inFinder = (x: number, y: number) =>
  [
    [0, 0],
    [SIZE - 7, 0],
    [0, SIZE - 7]
  ].some(([left, top]) => x >= left - 1 && x <= left + 7 && y >= top - 1 && y <= top + 7)

const qrPath = Array.from({ length: SIZE * SIZE }, (_, index) => [index % SIZE, Math.floor(index / SIZE)])
  .filter(([x, y]) => !inFinder(x, y) && (x * 7 + y * 13 + x * y * 3 + ((x * x + y * 5) % 11)) % 5 < 2)
  .map(([x, y]) => `M${x} ${y}h1v1h-1z`)
  .join('')

const Finder = ({ x, y }: { x: number; y: number }) => (
  <path fillRule='evenodd' d={`M${x} ${y}h7v7h-7z M${x + 1} ${y + 1}v5h5v-5z M${x + 2} ${y + 2}h3v3h-3z`} />
)

const visuals: Record<ChannelId, ReactNode> = {
  email: (
    <div className={styles.editor}>
      <ul className={styles.blocks}>
        {emailBlocks.map(block => (
          <li key={block.name}>
            <i className={block.icon} />
            {block.name}
          </li>
        ))}
      </ul>
      <div className={styles.emailPage}>
        <picture className={styles.emailPhoto}>
          <source type='image/avif' srcSet={mountainsAvif.src} />
          <img src={mountainsWebp.src} alt='' loading='lazy' decoding='async' />
        </picture>
        <div className={styles.emailSelected}>
          <strong>Winter jackets are here</strong>
        </div>
        <p>Warm enough for Mustang, light enough for the microbus. See the new range in store or online.</p>
        <span>See the jackets</span>
      </div>
    </div>
  ),
  telegram: (
    <div className={styles.chat}>
      <p className={styles.chatOut}>/start</p>
      <p className={styles.chatIn}>You’re subscribed. We’ll message you when there’s something new.</p>
      <p className={styles.chatIn}>Weekend deals: 20% off all shawls until Sunday evening.</p>
      <div className={styles.audience}>
        <span>Send to</span>
        <b>Everyone</b>
        <b data-off>Members</b>
        <b data-off>Kathmandu</b>
      </div>
    </div>
  ),
  whatsapp: (
    <div className={styles.phone}>
      <p>Scan to link your number</p>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} shapeRendering='crispEdges'>
        <path d={qrPath} />
        <Finder x={0} y={0} />
        <Finder x={SIZE - 7} y={0} />
        <Finder x={0} y={SIZE - 7} />
      </svg>
      <small>Waiting for QR scan</small>
    </div>
  ),
  sms: (
    <div className={styles.smsCard}>
      <p>
        <i className='tabler-calendar-event' />
        Scheduled for Friday, 9:00 AM
      </p>
      <ul>
        {smsStatuses.map(item => (
          <li key={item.phone}>
            <span>{item.phone}</span>
            <span>{item.network}</span>
            <span data-status={item.status}>{item.status}</span>
          </li>
        ))}
      </ul>
    </div>
  ),
  messenger: (
    <div className={styles.chat}>
      <p className={styles.chatIn}>Hi! Do you have these boots in size 40?</p>
      <p className={styles.chatOut}>Size 40 is back in stock. Shall we keep a pair for you?</p>
      <p className={styles.chatIn}>Yes please, I’ll come by after work</p>
    </div>
  )
}

const ChannelPanels = () => {
  return (
    <ul className={styles.panels}>
      {channels.map(channel => (
        <li key={channel.id} id={`channel-${channel.id}`} className={styles.panel} data-channel={channel.id}>
          <div className={styles.panelText}>
            <h3>
              <i className={channel.icon} aria-hidden='true' />
              {channel.name}
            </h3>
            <p>{channel.description}</p>
            <dl>
              <div>
                <dt>Sends through</dt>
                <dd>{channel.sendsThrough}</dd>
              </div>
              <div>
                <dt>Starts on</dt>
                <dd>{channel.plan}</dd>
              </div>
            </dl>
          </div>
          <div className={styles.visual} aria-hidden='true'>
            {visuals[channel.id]}
          </div>
        </li>
      ))}
    </ul>
  )
}

export default ChannelPanels
