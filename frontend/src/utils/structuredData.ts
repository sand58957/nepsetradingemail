// Data Imports
import { landingFaqs } from '@/data/landingFaqs'

// The product and its questions, for the homepage and the pricing page: both show the
// same plans and the same questions.
export const productJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Nepal Fillings',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  description: 'Dashboard for sending email, SMS, WhatsApp, Telegram and Messenger campaigns to customers in Nepal.',
  url: 'https://nepalfillings.com',
  offers: {
    '@type': 'AggregateOffer',
    priceCurrency: 'NPR',
    // The pricing table's four tiers: Free, Growing Business and Advanced (priced
    // by subscriber count, topping out at 200,000) and Enterprise, quoted on request.
    lowPrice: '0',
    highPrice: '186500',
    offerCount: '4'
  },
  provider: {
    '@type': 'Organization',
    name: 'Marketminds Investment Group Pvt Ltd',
    url: 'https://nepalfillings.com',
    logo: 'https://nepalfillings.com/images/logo.png',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Koteshwor',
      addressLocality: 'Kathmandu',
      addressCountry: 'NP'
    },
    contactPoint: [
      {
        '@type': 'ContactPoint',
        telephone: '+977-9802348957',
        contactType: 'customer service',
        email: 'admin@nepalfillings.com'
      }
    ]
    // sameAs used to list nepsetrading.com, which merged this product with a
    // separate stock-market brand in search and AI answers.
  }
}

// Built from the same list the pages render, so the markup always matches what
// visitors read. Google shows FAQ rich results only for government and health
// sites, so this is for answer engines, not a search feature.
export const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: landingFaqs.map(faq => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: { '@type': 'Answer', text: faq.answer }
  }))
}
