// React Imports
import type { ReactNode } from 'react'

// Next Imports
import Link from 'next/link'

// MUI Imports
import Card from '@mui/material/Card'

// Style Imports
import styles from './dashboard.module.css'

type Props = {
  title: string
  link?: { label: string; href: string }

  /** Set for tables, which run to the edges of the card */
  flush?: boolean
  children: ReactNode
}

const Panel = ({ title, link, flush, children }: Props) => (
  <Card component='section' className={styles.panel}>
    <div className={styles.panelHead}>
      <h2>{title}</h2>
      {link && (
        <Link href={link.href} className={styles.panelLink}>
          {link.label}
        </Link>
      )}
    </div>
    {flush ? children : <div className={styles.panelBody}>{children}</div>}
  </Card>
)

export default Panel
