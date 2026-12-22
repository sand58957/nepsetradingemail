// React Imports
import type { ReactNode } from 'react'

// Style Imports
import styles from './dashboard.module.css'

type Props = {
  icon: string
  title: string
  children?: ReactNode
  action?: ReactNode
}

const EmptyState = ({ icon, title, children, action }: Props) => (
  <div className={styles.empty}>
    <i className={icon} aria-hidden='true' />
    <h3>{title}</h3>
    {children && <p>{children}</p>}
    {action}
  </div>
)

export default EmptyState
