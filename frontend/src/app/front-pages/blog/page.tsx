import Link from 'next/link'
import { notFound } from 'next/navigation'

import type { Metadata } from 'next'

import { getApiBase } from '@/utils/apiBase'
import { pagedPath, pageMetadata, parsePageParam } from '@/utils/seo'

const API_URL = getApiBase()
const BASE_URL = 'https://nepalfillings.com'

// Each page of the archive is its own URL. Every page used to declare /blog as its
// canonical, which asked search engines to ignore pages 2 to 134 and the posts
// reachable only through them.
export async function generateMetadata({
  searchParams
}: {
  searchParams: Promise<{ page?: string | string[] }>
}): Promise<Metadata> {
  const page = parsePageParam((await searchParams).page) ?? 1

  return pageMetadata({
    path: pagedPath('/blog', page),
    title: page === 1 ? 'Nepal Fillings Blog: Marketing Guides for Nepal' : `Nepal Fillings Blog – Page ${page}`,
    description:
      page === 1
        ? 'Guides to email, SMS, WhatsApp, Telegram and Messenger marketing for businesses in Nepal, published by Nepal Fillings.'
        : `Page ${page} of the Nepal Fillings blog archive, newest articles first.`
  })
}

interface BlogPost {
  id: number
  title: string
  slug: string
  excerpt: string
  featured_image_url?: string
  featured_image_alt?: string
  published_at: string
  reading_time?: number
  category?: {
    id: number
    name: string
    slug: string
  }
  author?: {
    id: number
    name: string
    slug: string
    avatar?: string
  }
}

interface PostsResponse {
  success: boolean
  data: BlogPost[]
  total: number
  page: number
  per_page: number
  total_pages: number
}

async function getPublishedPosts(page = 1): Promise<PostsResponse> {
  try {
    const res = await fetch(`${API_URL}/public/blog/posts?page=${page}&per_page=12`, {
      next: { revalidate: 60 }
    })

    if (!res.ok) return { success: false, data: [], total: 0, page: 1, per_page: 12, total_pages: 0 }

    return res.json()
  } catch {
    return { success: false, data: [], total: 0, page: 1, per_page: 12, total_pages: 0 }
  }
}

async function getCategories(): Promise<{ id: number; name: string; slug: string; post_count: number }[]> {
  try {
    const res = await fetch(`${API_URL}/public/blog/categories`, {
      next: { revalidate: 300 }
    })

    if (!res.ok) return []

    const json = await res.json()

    return json.success ? json.data : []
  } catch {
    return []
  }
}

// metadata is exported at the top of the file

export default async function BlogListingPage({
  searchParams
}: {
  searchParams: Promise<{ page?: string | string[] }>
}) {
  const params = await searchParams
  const parsedPage = parsePageParam(params.page)

  // ?page=abc, ?page=0 and the like are not pages of this archive.
  if (parsedPage === null) notFound()

  const currentPage = parsedPage
  const [postsResponse, categories] = await Promise.all([getPublishedPosts(currentPage), getCategories()])

  const posts = postsResponse.data || []
  // Fall back to computing this: when the API omitted total_pages it was 0,
  // the pagination block below never rendered, and every post past the first
  // page became reachable only through the sitemap.
  const totalPages = postsResponse.total_pages || Math.ceil((postsResponse.total || 0) / (postsResponse.per_page || 12))

  // ?page=999 used to answer 200 with an empty listing. Only when the API answered,
  // so an outage never turns real pages into 404s.
  if (postsResponse.success && currentPage > Math.max(1, totalPages)) notFound()

  const blogListSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Nepal Fillings Blog',
    description:
      'Guides to email, SMS, WhatsApp, Telegram and Messenger marketing for businesses in Nepal, published by Nepal Fillings.',
    url: `${BASE_URL}${pagedPath('/blog', currentPage)}`,
    isPartOf: {
      '@type': 'WebSite',
      name: 'Nepal Fillings',
      url: BASE_URL
    }
  }

  return (
    <>
      <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: JSON.stringify(blogListSchema) }} />

      {/* Blog Header */}
      <header className='blog-list-header'>
        <h1 className='blog-list-title'>Nepal Fillings blog{currentPage > 1 ? ` – page ${currentPage}` : ''}</h1>
        <p className='blog-list-subtitle'>Guides to email, SMS and WhatsApp marketing for businesses in Nepal.</p>
      </header>

      {/* Category Filters */}
      {categories.length > 0 && (
        <nav className='blog-cat-nav'>
          <Link href='/blog' className='blog-cat-chip blog-cat-chip-active'>
            All posts
          </Link>
          {categories.map(cat => (
            <Link key={cat.id} href={`/blog/category/${cat.slug}`} className='blog-cat-chip'>
              {cat.name} ({cat.post_count})
            </Link>
          ))}
        </nav>
      )}

      {/* Posts Grid */}
      {posts.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px' }}>
          <p className='blog-list-empty'>No blog posts published yet.</p>
        </div>
      ) : (
        <div className='blog-posts-grid'>
          {posts.map(post => (
            <article key={post.id} className='blog-post-card'>
              {/* Featured Image */}
              {post.featured_image_url && (
                <Link href={`/blog/${post.slug}`}>
                  <img
                    src={post.featured_image_url}
                    alt={post.featured_image_alt || post.title}
                    className='blog-post-img'
                  />
                </Link>
              )}

              <div style={{ padding: 24 }}>
                {/* Category Chip */}
                {post.category && (
                  <Link href={`/blog/category/${post.category.slug}`} className='blog-post-cat'>
                    {post.category.name}
                  </Link>
                )}

                {/* Title */}
                <h2 className='blog-post-title'>
                  <Link href={`/blog/${post.slug}`} className='blog-post-title-link'>
                    {post.title}
                  </Link>
                </h2>

                {/* Excerpt */}
                <p className='blog-post-excerpt'>{post.excerpt}</p>

                {/* Meta Row */}
                <div className='blog-post-meta'>
                  {post.author && (
                    <Link href={`/blog/author/${post.author.slug}`} className='blog-post-author'>
                      {post.author.avatar && (
                        <img
                          src={post.author.avatar}
                          alt={post.author.name}
                          style={{ width: 24, height: 24, borderRadius: '50%', objectFit: 'cover' }}
                        />
                      )}
                      {post.author.name}
                    </Link>
                  )}
                  <span>&middot;</span>
                  <time dateTime={post.published_at}>
                    {new Date(post.published_at).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric'
                    })}
                  </time>
                  {post.reading_time && (
                    <>
                      <span>&middot;</span>
                      <span>{post.reading_time} min read</span>
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <nav className='blog-pagination'>
          {currentPage > 1 && (
            <Link href={`/blog?page=${currentPage - 1}`} className='blog-page-btn'>
              &larr; Previous
            </Link>
          )}
          <span className='blog-page-info'>
            Page {currentPage} of {totalPages}
          </span>
          {currentPage < totalPages && (
            <Link href={`/blog?page=${currentPage + 1}`} className='blog-page-btn blog-page-btn-next'>
              Next &rarr;
            </Link>
          )}
        </nav>
      )}

      {/* Blog Listing Styles - Dark/Light mode aware */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            /* Colours come from the public site's tokens, which already handle dark mode */
            .blog-root {
              --bl-text: var(--nf-body); --bl-heading: var(--nf-ink); --bl-muted: var(--nf-body); --bl-light: var(--nf-muted);
              --bl-bg: var(--nf-bg); --bl-card: var(--nf-raised); --bl-card-border: var(--nf-line); --bl-card-hover: var(--nf-shadow);
              --bl-cat-bg: var(--nf-raised); --bl-cat-text: var(--nf-ink); --bl-cat-border: var(--nf-line-strong);
              --bl-cat-active-bg: var(--nf-ink); --bl-cat-active-text: var(--nf-bg);
              --bl-chip-bg: var(--nf-soft); --bl-chip-text: var(--nf-ink);
              --bl-page-bg: var(--nf-raised); --bl-page-text: var(--nf-ink); --bl-page-border: var(--nf-line-strong);
            }
            .blog-list-header { text-align: center; margin-bottom: 48px; }
            .blog-back-link { color: var(--nf-link); text-decoration: none; font-size: 14px; font-weight: 500; }
            .blog-back-link:hover { text-decoration: underline; }
            .blog-list-title { font-family: var(--nf-font-display), sans-serif; font-size: 48px; font-weight: 700; letter-spacing: -0.02em; color: var(--bl-heading); margin: 16px 0 12px; line-height: 1.2; }
            .blog-list-subtitle { font-size: 18px; color: var(--bl-muted); max-width: 640px; margin: 0 auto; line-height: 1.6; }
            .blog-list-empty { font-size: 18px; color: var(--bl-light); }
            .blog-cat-nav { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-bottom: 40px; }
            .blog-cat-chip { padding: 6px 16px; border-radius: 20px; font-size: 14px; font-weight: 500; text-decoration: none; background-color: var(--bl-cat-bg); color: var(--bl-cat-text); border: 1px solid var(--bl-cat-border); transition: all 0.2s; }
            .blog-cat-chip:hover { background-color: var(--bl-cat-active-bg); color: var(--bl-cat-active-text); border-color: var(--bl-cat-active-bg); }
            .blog-cat-chip-active { background-color: var(--bl-cat-active-bg) !important; color: var(--bl-cat-active-text) !important; border-color: var(--bl-cat-active-bg) !important; }
            .blog-posts-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr)); gap: 24px; }
            .blog-post-card { border-radius: 12px; overflow: hidden; border: 1px solid var(--bl-card-border); background-color: var(--bl-card); transition: box-shadow 0.2s ease, transform 0.2s ease; }
            .blog-post-card:hover { box-shadow: var(--bl-card-hover); transform: translateY(-2px); }
            .blog-post-img { width: 100%; height: 200px; object-fit: cover; display: block; }
            .blog-post-cat { display: inline-block; padding: 3px 10px; border-radius: 12px; font-size: 12px; font-weight: 600; background-color: var(--bl-chip-bg); color: var(--bl-chip-text); text-decoration: none; margin-bottom: 12px; }
            .blog-post-title { margin: 0 0 8px; font-size: 20px; font-weight: 700; line-height: 1.3; }
            .blog-post-title-link { color: var(--bl-heading); text-decoration: none; }
            .blog-post-title-link:hover { color: var(--nf-link); }
            .blog-post-excerpt { font-size: 14px; color: var(--bl-muted); line-height: 1.6; margin: 0 0 16px; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
            .blog-post-meta { display: flex; align-items: center; gap: 12px; font-size: 13px; color: var(--bl-light); }
            .blog-post-author { display: flex; align-items: center; gap: 6px; text-decoration: none; color: var(--bl-muted); font-weight: 500; }
            .blog-post-author:hover { color: var(--nf-link); }
            .blog-pagination { display: flex; justify-content: center; align-items: center; gap: 8px; margin-top: 48px; }
            .blog-page-btn { padding: 8px 16px; border-radius: 8px; font-size: 14px; font-weight: 500; text-decoration: none; background-color: var(--bl-page-bg); color: var(--bl-page-text); border: 1px solid var(--bl-page-border); }
            .blog-page-btn:hover { background-color: var(--nf-ink); color: var(--nf-bg); border-color: var(--nf-ink); }
            .blog-page-btn-next { background-color: var(--nf-ink) !important; color: var(--nf-bg) !important; border-color: var(--nf-ink) !important; }
            .blog-page-info { font-size: 14px; color: var(--bl-muted); padding: 8px 12px; }
            @media (max-width: 768px) {
              .blog-list-title { font-size: 34px; }
              .blog-list-subtitle { font-size: 15px; padding: 0 8px; }
              .blog-posts-grid { grid-template-columns: 1fr; gap: 16px; }
              .blog-cat-nav { gap: 6px; margin-bottom: 24px; }
              .blog-cat-chip { padding: 5px 12px; font-size: 13px; }
              .blog-pagination { gap: 4px; flex-wrap: wrap; }
              .blog-page-btn { padding: 6px 12px; font-size: 13px; }
            }
            @media (max-width: 480px) {
              .blog-list-title { font-size: 30px; }
              .blog-list-subtitle { font-size: 14px; }
              .blog-post-title { font-size: 17px; }
            }
          `
        }}
      />
    </>
  )
}
