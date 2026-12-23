// React Imports
import type { ReactNode } from 'react'

// Component Imports
import RidgeLines from '@components/layout/shared/RidgeLines'

// Style Imports
import styles from './PageBand.module.css'

/** The blue top of the main pages: the title, its buttons and the numbers that matter most */
const PageBand = ({ children }: { children: ReactNode }) => (
  <div className={styles.root}>
    <RidgeLines className={styles.lines} />
    {children}
  </div>
)

export default PageBand
