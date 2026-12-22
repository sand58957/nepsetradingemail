// Next Imports
import { Figtree } from 'next/font/google'

// Third-party Imports
import classnames from 'classnames'

// Type Imports
import type { ChildrenType } from '@core/types'

// Component Imports
import Footer from '@components/layout/front-pages/Footer'
import Header from '@components/layout/front-pages/Header'
import PageSlot from '@layouts/components/PageSlot'

// Util Imports
import { frontLayoutClasses } from '@layouts/utils/layoutClasses'

// Styles Imports
import styles from './styles.module.css'

// Headings on the public pages. Not preloaded, because the bundler then preloads it on
// the dashboard too, which has no use for it.
const displayFont = Figtree({
  subsets: ['latin'],
  display: 'swap',
  preload: false,
  variable: '--nf-font-display'
})

const FrontLayout = ({ children }: ChildrenType) => {
  return (
    <div className={classnames(frontLayoutClasses.root, displayFont.variable, styles.root)}>
      <Header />
      <main>
        <PageSlot>{children}</PageSlot>
      </main>
      <Footer />
    </div>
  )
}

export default FrontLayout
