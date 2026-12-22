// React Imports
import type { ReactNode } from 'react'

// Next Imports
import Link from 'next/link'

// Type Imports
import type { ChannelId } from '@configs/channels'

// Config Imports
import { getChannel } from '@configs/channels'

// Style Imports
import styles from './dashboard.module.css'

type Props = {
  title: ReactNode
  description?: ReactNode
  channel?: ChannelId

  /** Shown beside the title: a status chip, a member count */
  status?: ReactNode

  /** The page above this one */
  back?: { label: string; href: string }
  actions?: ReactNode
}

const PageHeader = ({ title, description, channel, status, back, actions }: Props) => (
  <header className={styles.header}>
    <div>
      {back && (
        <Link href={back.href} className={styles.back}>
          <i className='tabler-chevron-left' aria-hidden='true' />
          {back.label}
        </Link>
      )}
      <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
        <h1>
          {channel && <i className={getChannel(channel).icon} aria-hidden='true' />}
          {title}
        </h1>
        {status}
      </div>
      {description && <div className={styles.headerNote}>{description}</div>}
    </div>
    {actions && <div className={styles.headerActions}>{actions}</div>}
  </header>
)

export default PageHeader
