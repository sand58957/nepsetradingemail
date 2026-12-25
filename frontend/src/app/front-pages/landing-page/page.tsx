// Next Imports
import type { Metadata } from 'next'

// Component Imports
import LandingPageWrapper from '@views/front-pages/landing-page'

// Util Imports
import { pageMetadata } from '@/utils/seo'
import { faqJsonLd, productJsonLd } from '@/utils/structuredData'

export const metadata: Metadata = pageMetadata({
  path: '/',
  // Was "#1 Digital Marketing Platform in Nepal": a ranking nobody measured.
  title: 'Nepal Fillings – Bulk SMS, Email & WhatsApp Marketing',
  description:
    'Send bulk SMS, email, WhatsApp, Telegram and Messenger campaigns to customers in Nepal from one dashboard. Plans priced in NPR, with a free plan to start.'
})

const LandingPage = () => {
  return (
    <>
      <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }} />
      <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <LandingPageWrapper />
    </>
  )
}

export default LandingPage
