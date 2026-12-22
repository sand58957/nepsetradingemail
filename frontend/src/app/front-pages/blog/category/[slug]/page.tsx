import Link from 'next/link'
import { notFound } from 'next/navigation'

import type { Metadata } from 'next'

import { getApiBase } from '@/utils/apiBase'
import { BLOG_NAME, pagedPath, pageMetadata, parsePageParam, withBrand } from '@/utils/seo'

const API_URL = getApiBase()
const BASE_URL = 'https://nepalfillings.com'

interface BlogCategory {
  id: number
  name: string
  slug: string
  description?: string
  post_count?: number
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
  category?: { id: number; name: string; slug: string }
  author?: { id: number; name: string; slug: string; avatar?: string }
}

interface CategoryResponse {
  success: boolean
  data: BlogCategory
}

interface PostsResponse {
  success: boolean
  data: BlogPost[]
  total: number
  page: number
  per_page: number
  total_pages: number
}

async function getCategory(slug: string): Promise<BlogCategory | null> {
  try {
    const res = await fetch(`${API_URL}/public/blog/categories/${slug}`, {
      next: { revalidate: 300 }
    })

    if (!res.ok) return null

    const json: CategoryResponse = await res.json()

    return json.success ? json.data : null
  } catch {
    return null
  }
}

async function getCategoryPosts(slug: string, page = 1): Promise<PostsResponse> {
  try {
    const res = await fetch(`${API_URL}/public/blog/categories/${slug}/posts?page=${page}&per_page=12`, {
      next: { revalidate: 60 }
    })

    if (!res.ok) return { success: false, data: [], total: 0, page: 1, per_page: 12, total_pages: 0 }

    return res.json()
  } catch {
    return { success: false, data: [], total: 0, page: 1, per_page: 12, total_pages: 0 }
  }
}

export async function generateMetadata({
  params,
  searchParams
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ page?: string | string[] }>
}): Promise<Metadata> {
  const [{ slug }, sp] = await Promise.all([params, searchParams])
  const category = await getCategory(slug)

  if (!category) {
    return { title: { absolute: `Category not found | ${BLOG_NAME}` }, robots: { index: false, follow: true } }
  }

  const page = parsePageParam(sp.page) ?? 1

  // Absolute title: the blog layout's "%s | Nepal Fillings Blog" template used to be
  // appended to a title that already ended in the brand, doubling it.
  return pageMetadata({
    path: pagedPath(`/blog/category/${category.slug}`, page),
    title: withBrand(page === 1 ? `${category.name} Articles` : `${category.name} Articles – Page ${page}`, BLOG_NAME),
    description:
      category.description ||
      `${category.post_count ?? ''} ${category.name.toLowerCase()} articles from the Nepal Fillings blog, newest first.`.trim()
  })
}

export default async function CategoryPage({
  params,
  searchParams
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ page?: string | string[] }>
}) {
  const { slug } = await params
  const resolvedSearchParams = await searchParams
  const parsedPage = parsePageParam(resolvedSearchParams.page)

  if (parsedPage === null) notFound()

  const currentPage = parsedPage

  const [category, postsResponse] = await Promise.all([getCategory(slug), getCategoryPosts(slug, currentPage)])

  if (!category) {
    notFound()
  }

  const posts = postsResponse.data || []
  const totalPages = postsResponse.total_pages || 0

  // ?page=999 used to answer 200 with "No articles in this category yet".
  if (postsResponse.success && currentPage > Math.max(1, totalPages)) notFound()

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: `${BASE_URL}/blog` },
      { '@type': 'ListItem', position: 3, name: category.name, item: `${BASE_URL}/blog/category/${category.slug}` }
    ]
  }

  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${category.name} - Nepal Fillings Blog`,
    description: category.description || `Articles about ${category.name}`,
    url: `${BASE_URL}${pagedPath(`/blog/category/${category.slug}`, currentPage)}`,
    isPartOf: {
      '@type': 'WebSite',
      name: 'Nepal Fillings',
      url: BASE_URL
    }
  }

  return (
    <>
      <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionSchema) }} />

      {/* Breadcrumb */}
      <nav style={{ marginBottom: 24, fontSize: 14, color: 'var(--nf-muted)' }}>
        <Link href='/' style={{ color: 'var(--nf-link)', textDecoration: 'none' }}>
          Home
        </Link>
        <span style={{ margin: '0 8px' }}>/</span>
        <Link href='/blog' style={{ color: 'var(--nf-link)', textDecoration: 'none' }}>
          Blog
        </Link>
        <span style={{ margin: '0 8px' }}>/</span>
        <span style={{ color: 'var(--nf-body)' }}>{category.name}</span>
      </nav>

      {/* Category Header */}
      <header style={{ marginBottom: 40 }}>
        <h1
          style={{
            fontFamily: 'var(--nf-font-display), sans-serif',
            fontSize: 36,
            fontWeight: 800,
            color: 'var(--nf-ink)',
            margin: '0 0 12px'
          }}
        >
          {category.name}
        </h1>
        {category.description && (
          <p style={{ fontSize: 17, color: 'var(--nf-body)', lineHeight: 1.6, margin: 0, maxWidth: 700 }}>
            {category.description}
          </p>
        )}
        {category.post_count !== undefined && (
          <p style={{ fontSize: 14, color: 'var(--nf-muted)', margin: '8px 0 0' }}>
            {category.post_count} {category.post_count === 1 ? 'article' : 'articles'}
          </p>
        )}
      </header>

      {/* Posts Grid */}
      {posts.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px' }}>
          <p style={{ fontSize: 18, color: 'var(--nf-muted)' }}>No articles in this category yet.</p>
          <Link href='/blog' style={{ color: 'var(--nf-link)', textDecoration: 'none', fontWeight: 500 }}>
            &larr; Browse all articles
          </Link>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: 24
          }}
        >
          {posts.map(post => (
            <article
              key={post.id}
              style={{
                borderRadius: 12,
                overflow: 'hidden',
                border: '1px solid var(--nf-line)',
                backgroundColor: 'var(--nf-raised)'
              }}
            >
              {post.featured_image_url && (
                <Link href={`/blog/${post.slug}`}>
                  <img
                    src={post.featured_image_url}
                    alt={post.featured_image_alt || post.title}
                    style={{ width: '100%', height: 200, objectFit: 'cover', display: 'block' }}
                  />
                </Link>
              )}
              <div style={{ padding: 24 }}>
                <h2 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 700, lineHeight: 1.3 }}>
                  <Link href={`/blog/${post.slug}`} style={{ color: 'var(--nf-ink)', textDecoration: 'none' }}>
                    {post.title}
                  </Link>
                </h2>
                <p
                  style={{
                    fontSize: 14,
                    color: 'var(--nf-body)',
                    lineHeight: 1.6,
                    margin: '0 0 16px',
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden'
                  }}
                >
                  {post.excerpt}
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13, color: 'var(--nf-muted)' }}>
                  {post.author && (
                    <Link
                      href={`/blog/author/${post.author.slug}`}
                      style={{ textDecoration: 'none', color: 'var(--nf-body)', fontWeight: 500 }}
                    >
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
        <nav style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 48 }}>
          {currentPage > 1 && (
            <Link
              href={`/blog/category/${slug}?page=${currentPage - 1}`}
              style={{
                padding: '8px 16px',
                borderRadius: 8,
                fontSize: 14,
                fontWeight: 500,
                textDecoration: 'none',
                backgroundColor: 'var(--nf-raised)',
                color: 'var(--nf-body)',
                border: '1px solid var(--nf-line)'
              }}
            >
              &larr; Previous
            </Link>
          )}
          <span style={{ fontSize: 14, color: 'var(--nf-body)', padding: '8px 12px' }}>
            Page {currentPage} of {totalPages}
          </span>
          {currentPage < totalPages && (
            <Link
              href={`/blog/category/${slug}?page=${currentPage + 1}`}
              style={{
                padding: '8px 16px',
                borderRadius: 8,
                fontSize: 14,
                fontWeight: 500,
                textDecoration: 'none',
                backgroundColor: 'var(--nf-ink)',
                color: 'var(--nf-bg)'
              }}
            >
              Next &rarr;
            </Link>
          )}
        </nav>
      )}
    </>
  )
}
