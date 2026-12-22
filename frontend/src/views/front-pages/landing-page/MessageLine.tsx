// React Imports
import type { CSSProperties, ReactNode } from 'react'

// Data Imports
import { channelById } from '@/data/landingChannels'
import type { ChannelId } from '@/data/landingChannels'

// Styles Imports
import styles from './hero.module.css'

type Message = { id: ChannelId; x: number; from: string; text: ReactNode }

// Five messages on one line across the mountains, in the five colours and the order
// of Himalayan prayer flags: blue, white, red, green, yellow. The cards borrow the
// colours only. They carry no prayers, religious images or other sacred marks.
// `x` is the card's place along the line, from 0 to 1.
const messages: Message[] = [
  {
    id: 'telegram',
    x: 0.13,
    from: 'NEPSE trading group',
    text: 'The market opens at 11. Today’s watchlist is ready.'
  },
  { id: 'messenger', x: 0.315, from: 'Shoe shop', text: 'Size 40 is back in stock. Shall we keep a pair for you?' },
  { id: 'email', x: 0.5, from: 'Clothing store', text: 'Our Dashain collection: a first look for subscribers' },
  {
    id: 'whatsapp',
    x: 0.685,
    from: 'Bakery',
    text: (
      <>
        <span lang='ne'>नमस्ते!</span> Your cake is ready to collect from 4 PM.
      </>
    )
  },
  { id: 'sms', x: 0.87, from: 'Dental clinic', text: 'Reminder: your appointment is tomorrow at 2:30 PM.' }
]

const MessageLine = () => {
  return (
    <div className={styles.line}>
      <div className={styles.lineScroll}>
        <div className={styles.lineInner}>
          {/* A parabola from edge to edge. The cards sit on the same curve: see --drop and --tilt. */}
          <svg className={styles.string} viewBox='0 0 100 100' preserveAspectRatio='none' aria-hidden='true'>
            <path d='M0 0 Q50 200 100 0' vectorEffect='non-scaling-stroke' />
          </svg>
          <ul className={styles.cards} aria-label='Sample messages, one for each channel'>
            {messages.map((message, index) => {
              const channel = channelById[message.id]
              const offset = 2 * message.x - 1

              return (
                <li
                  key={message.id}
                  className={styles.card}
                  data-channel={message.id}
                  style={
                    {
                      '--x': message.x,
                      '--drop': 1 - offset * offset,
                      '--tilt': -offset,
                      '--delay': `${index * -1.7}s`,
                      '--order': Math.abs(index - 2)
                    } as CSSProperties
                  }
                >
                  <a href={`#channel-${message.id}`} className={styles.cloth}>
                    <span className={styles.cardChannel}>
                      <i className={channel.icon} aria-hidden='true' />
                      {channel.name}
                    </span>
                    <span className={styles.cardText}>{message.text}</span>
                    <span className={styles.cardFrom}>{message.from}</span>
                  </a>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
      <p className={styles.lineNote}>Sample messages. Choose one to see how the channel works.</p>
    </div>
  )
}

export default MessageLine
