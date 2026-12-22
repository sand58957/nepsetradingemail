// Next Imports
import Link from 'next/link'

// Component Imports
import MessagePage from '@components/layout/shared/MessagePage'
import SavedMode from '@components/layout/shared/SavedMode'

// Config Imports
import themeConfig from '@configs/themeConfig'

const modeKey = `${themeConfig.templateName.toLowerCase().split(' ').join('-')}-mui-template-mode`

const NotFound = () => (
  <MessagePage
    code='Error 404'
    title='We can’t find that page'
    description='The link may be old, or the address may have a typing mistake.'
  >
    <SavedMode storageKey={modeKey} />
    {/* A way onward besides the homepage: this page used to be a dead end. */}
    <p>
      <Link href='/pricing'>Pricing</Link> · <Link href='/blog'>Blog</Link> · <Link href='/about'>About</Link> ·{' '}
      <Link href='/#contact-us'>Contact us</Link>
    </p>
  </MessagePage>
)

export default NotFound
