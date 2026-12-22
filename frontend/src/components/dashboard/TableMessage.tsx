// React Imports
import type { ReactNode } from 'react'

// Style Imports
import styles from './dashboard.module.css'

/** What a table says when it has no rows. On a phone the table is wider than the screen, so this keeps to the part in view */
const TableMessage = ({ children }: { children: ReactNode }) => <div className={styles.tableMessage}>{children}</div>

export default TableMessage
