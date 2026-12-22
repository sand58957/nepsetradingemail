// Third-party Imports
import classnames from 'classnames'

// Config Imports
import { getChannel } from '@configs/channels'
import type { ChannelId } from '@configs/channels'

// Style Imports
import styles from './ChannelBadge.module.css'

type Props = {
  channel: ChannelId
  large?: boolean
}

const ChannelBadge = ({ channel, large }: Props) => (
  <span className={classnames(styles.badge, styles[channel], { [styles.large]: large })} aria-hidden='true'>
    <i className={getChannel(channel).icon} />
  </span>
)

export default ChannelBadge
