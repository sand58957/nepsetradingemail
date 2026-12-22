// React Imports
import type { ReactNode } from 'react'

// Next Imports
import Link from 'next/link'

// Component Imports
import Logo from '@components/layout/shared/Logo'
import Scenery from '@components/layout/shared/Scenery'
import KeepTyped from './KeepTyped'

// Style Imports
import styles from './AuthLayout.module.css'

type Props = {
  title: string
  description: string
  children: ReactNode
}

const AuthLayout = ({ title, description, children }: Props) => (
  <div className={styles.root}>
    <div className={styles.side}>
      <Scenery className={styles.scene} />
      <p>Reach customers all over Nepal</p>
    </div>
    <main className={styles.panel}>
      <Link href='/' className='self-start' aria-label='Nepal Fillings home page'>
        <Logo />
      </Link>
      <div className={styles.form}>
        <div className='flex flex-col gap-1'>
          <h1>{title}</h1>
          <p className='text-textSecondary'>{description}</p>
        </div>
        <KeepTyped />
        {children}
      </div>
    </main>
  </div>
)

export default AuthLayout
