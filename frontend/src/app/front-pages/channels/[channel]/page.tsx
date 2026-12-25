// Next Imports
import { notFound } from 'next/navigation'

import type { Metadata } from 'next'

// Component Imports
import ChannelPageView from '@views/front-pages/channel'

// Data Imports
import { channelPages } from '@/data/channelPages'

// Util Imports
import { pageMetadata, SITE_NAME, SITE_URL } from '@/utils/seo'

type Props = { params: Promise<{ channel: string }> }

// Reached through its clean address (/bulk-sms and so on): see next.config.ts
const pageFor = (channel: string) => channelPages.find(page => page.id === channel)

export const dynamicParams = false

export function generateStaticParams() {
  return channelPages.map(page => ({ channel: page.id }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = pageFor((await params).channel)

  if (!page) return {}

  return pageMetadata({ path: `/${page.slug}`, title: page.title, description: page.description })
}

export default async function ChannelPage({ params }: Props) {
  const page = pageFor((await params).channel)

  if (!page) notFound()

  // The same questions the page shows, and where the page sits in the site
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: page.faqs.map(faq => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: { '@type': 'Answer', text: faq.answer }
      }))
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: SITE_NAME, item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: page.label, item: `${SITE_URL}/${page.slug}` }
      ]
    }
  ]

  return (
    <>
      {jsonLd.map(item => (
        <script key={item['@type']} type='application/ld+json' dangerouslySetInnerHTML={{ __html: JSON.stringify(item) }} />
      ))}
      <ChannelPageView page={page} />
    </>
  )
}
