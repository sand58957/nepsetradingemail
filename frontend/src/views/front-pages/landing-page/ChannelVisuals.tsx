// React Imports
import type { ReactNode } from 'react'

// Component Imports
import RidgeLines from '@components/layout/shared/RidgeLines'

// Data Imports
import type { ChannelId } from '@/data/landingChannels'

// Styles Imports
import styles from './channels.module.css'

// A small picture of each channel at work, for the homepage's cards and each channel's own page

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

export const channelVisuals: Record<ChannelId, ReactNode> = {
  email: (
    <div className={styles.letter}>
      <span className={styles.letterTop}>
        <RidgeLines />
      </span>
      <strong>Winter jackets are here</strong>
      <span>Warm enough for Mustang, light enough for the microbus.</span>
      <b>See the jackets</b>
    </div>
  ),
  telegram: (
    <div className={styles.chat}>
      <span data-out>/start</span>
      <span>You’re subscribed.</span>
      <span>Weekend deals: 20% off all shawls until Sunday.</span>
    </div>
  ),
  whatsapp: (
    <div className={styles.qr}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} shapeRendering='crispEdges'>
        <path d={qrPath} />
        <Finder x={0} y={0} />
        <Finder x={SIZE - 7} y={0} />
        <Finder x={0} y={SIZE - 7} />
      </svg>
      <span>Scan to link your number</span>
    </div>
  ),
  sms: (
    <ul className={styles.log}>
      <li>
        98•••••210 <b>Delivered</b>
      </li>
      <li>
        98•••••847 <b>Delivered</b>
      </li>
      <li>
        97•••••335 <b data-status='sent'>Sent</b>
      </li>
      <li>
        98•••••062 <b data-status='queued'>Queued</b>
      </li>
    </ul>
  ),
  messenger: (
    <div className={styles.chat}>
      <span>Do you have these boots in size 40?</span>
      <span data-out>Yes, just in. Shall we keep a pair?</span>
      <span>Yes please!</span>
    </div>
  )
}
