// Type Imports
import type { ChannelId } from '@configs/channels'

// Config Imports
import { getChannel } from '@configs/channels'

// Style Imports
import styles from './Showcase.module.css'

// One made-up shop, in the shapes of the real dashboard: SMS, WhatsApp and Telegram, week by week
const order: ChannelId[] = ['sms', 'whatsapp', 'telegram']

const weeks = [
  [420, 180, 260],
  [610, 240, 310],
  [380, 300, 280],
  [720, 340, 420],
  [560, 410, 390],
  [890, 460, 520],
  [740, 520, 610],
  [1080, 610, 700]
]

const messages = [
  {
    channel: 'whatsapp',
    text: 'Winter jackets are in. Reply with your size and we will keep one for you.',
    time: '10:24',
    state: 'Read'
  },
  { channel: 'sms', text: 'Order 1042 is ready to collect at our Patan shop.', time: '11:05', state: 'Delivered' }
] as const

const top = Math.max(...weeks.map(week => week.reduce((sum, value) => sum + value, 0)))
const total = weeks.flat().reduce((sum, value) => sum + value, 0)

/** What people get after signing in, drawn beside the sign-in form */
const Showcase = () => (
  <div className={styles.root} aria-hidden='true'>
    <div className={styles.messages}>
      {messages.map(message => (
        <div key={message.channel} className={styles.message}>
          <div className={styles.from}>
            <i
              className={getChannel(message.channel).icon}
              style={{ color: `var(--channel-${message.channel === 'sms' ? 'telegram' : message.channel})` }}
            />
            <strong>Himal Clothing</strong>
            <span>{message.time}</span>
          </div>
          <p>{message.text}</p>
          <div className={styles.state}>
            <i className='tabler-checks' />
            {message.state}
          </div>
        </div>
      ))}
    </div>
    <div className={styles.report}>
      <span className={styles.label}>Messages sent</span>
      <strong className={styles.total}>{total.toLocaleString('en-US')}</strong>
      <div className={styles.columns}>
        {weeks.map((week, index) => (
          <div key={index} style={{ animationDelay: `${index * 45}ms` }}>
            {week.map((value, channel) => (
              <span
                key={order[channel]}
                style={{ blockSize: `${(value / top) * 100}%`, backgroundColor: `var(--channel-${order[channel]})` }}
              />
            ))}
          </div>
        ))}
      </div>
      <div className={styles.key}>
        {order.map(channel => (
          <span key={channel}>
            <i style={{ backgroundColor: `var(--channel-${channel})` }} />
            {getChannel(channel).name}
          </span>
        ))}
      </div>
      <span className={styles.note}>Example from a made-up shop</span>
    </div>
  </div>
)

export default Showcase
