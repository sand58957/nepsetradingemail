import type { MetadataRoute } from 'next'

import { channelPages } from '@/data/channelPages'
import { getApiBase } from '@/utils/apiBase'

const BASE_URL = 'https://nepalfillings.com'
const API_URL = getApiBase()

// The deploy builds this file on another machine and reads the post list through the
// site's public address, where the edge may hand back a copy it stored up to an hour
// ago. That once put 352 archived posts into a freshly built sitemap. The deploy script
// sets this to a value no stored copy can match, so the build always gets the current list.
const FRESH = process.env.SITEMAP_FRESH ? `fresh=${encodeURIComponent(process.env.SITEMAP_FRESH)}` : ''

async function getBlogPosts(): Promise<Array<{ slug: string; updated_at: string; featured_image_url: string }>> {
  const allPosts: Array<{ slug: string; updated_at: string; featured_image_url: string }> = []

  try {
    // Paginate through all posts (API max 100 per page)
    let page = 1
    let hasMore = true

    while (hasMore) {
      const res = await fetch(`${API_URL}/public/blog/posts?per_page=100&page=${page}${FRESH && `&${FRESH}`}`, {
        next: { revalidate: 3600 }
      })

      if (!res.ok) break

      const json = await res.json()
      const posts = json.data || []

      for (const p of posts) {
        allPosts.push({
          slug: p.slug,
          updated_at: p.updated_at || p.published_at,
          featured_image_url: p.featured_image_url || ''
        })
      }

      // Check if there are more pages
      const total = json.total || 0

      if (allPosts.length >= total || posts.length < 100) {
        hasMore = false
      } else {
        page++
      }
    }
  } catch {
    // Return whatever we collected
  }

  return allPosts
}

async function getBlogCategories(): Promise<Array<{ slug: string }>> {
  try {
    const res = await fetch(`${API_URL}/public/blog/categories${FRESH && `?${FRESH}`}`, {
      next: { revalidate: 3600 }
    })

    if (!res.ok) return []

    const json = await res.json()

    return (json.data || []).map((c: any) => ({ slug: c.slug }))
  } catch {
    return []
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, categories] = await Promise.all([getBlogPosts(), getBlogCategories()])

  // Static pages with clean URLs (no /front-pages/ prefix)
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1.0
    },
    {
      url: `${BASE_URL}/blog`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9
    },
    // Clean URLs only. The /front-pages/ copies redirect here, and the help centre is
    // still a theme demo, kept out of search until it has real articles.
    {
      url: `${BASE_URL}/pricing`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.8
    },
    {
      url: `${BASE_URL}/about`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6
    },
    {
      url: `${BASE_URL}/privacy`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3
    },
    {
      url: `${BASE_URL}/terms`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3
    }
  ]

  // One page per channel
  const channelUrls: MetadataRoute.Sitemap = channelPages.map(page => ({
    url: `${BASE_URL}/${page.slug}`,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority: 0.9
  }))

  // Blog posts
  const blogPages: MetadataRoute.Sitemap = posts.map(post => ({
    url: `${BASE_URL}/blog/${post.slug}`,
    lastModified: new Date(post.updated_at),
    changeFrequency: 'weekly' as const,
    priority: 0.8
  }))

  // Blog categories
  const categoryPages: MetadataRoute.Sitemap = categories.map(cat => ({
    url: `${BASE_URL}/blog/category/${cat.slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.6
  }))

  return [...staticPages, ...channelUrls, ...blogPages, ...categoryPages]
}
