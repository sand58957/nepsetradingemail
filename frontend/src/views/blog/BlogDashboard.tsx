'use client'

// React Imports
import { useState, useEffect } from 'react'

// Next Imports
import { useRouter, useParams } from 'next/navigation'

// MUI Imports
import Grid from '@mui/material/Grid'
import Card from '@mui/material/Card'
import CardHeader from '@mui/material/CardHeader'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import Box from '@mui/material/Box'

// Component Imports
import { formatCount } from '@components/dashboard/format'
import StatStrip from '@components/dashboard/StatStrip'
import PageHeader from '@components/dashboard/PageHeader'

// Service Imports
import { blogService } from '@/services/blog'

// Type Imports
import type { BlogDashboardStats, BlogPost } from '@/types/blog'

const getSeoScoreColor = (score: number): string => {
  if (score >= 70) return 'success.main'
  if (score >= 40) return 'warning.main'

  return 'error.main'
}

const BlogDashboard = () => {
  const router = useRouter()
  const { lang } = useParams()
  const locale = (lang as string) || 'en'

  const [stats, setStats] = useState<BlogDashboardStats['stats'] | null>(null)
  const [recentPosts, setRecentPosts] = useState<BlogPost[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    const fetchDashboard = async () => {
      try {
        const response = await blogService.getDashboardStats()

        if (cancelled) return

        if (response.data) {
          setStats(response.data.stats)
          setRecentPosts(response.data.recent_posts || [])
        } else {
          setError('Failed to load blog dashboard data')
        }
      } catch (err: any) {
        if (cancelled) return

        if (err?.response?.status === 401) return

        console.error('Blog Dashboard fetch error:', err)
        setError('Failed to connect to server')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchDashboard()

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <Grid container spacing={6}>
      <Grid size={{ xs: 12 }}>
        <PageHeader
          title='Blog'
          description='Posts on your public website'
          actions={
            <>
              <Button variant='outlined' color='secondary' onClick={() => router.push(`/${locale}/blog/categories`)}>
                Categories
              </Button>
              <Button variant='outlined' color='secondary' onClick={() => router.push(`/${locale}/blog/authors`)}>
                Authors
              </Button>
              <Button variant='contained' onClick={() => router.push(`/${locale}/blog/posts/create`)}>
                New post
              </Button>
            </>
          }
        />
      </Grid>

      <Grid size={{ xs: 12 }}>
        <StatStrip
          loading={loading}
          stats={[
            {
              label: 'Posts',
              value: formatCount(stats?.total_posts),
              hint: `${formatCount(stats?.published_posts)} published, ${formatCount(stats?.draft_posts)} drafts`
            },
            { label: 'Views', value: formatCount(stats?.total_views), hint: 'All posts' },
            {
              label: 'Authors',
              value: formatCount(stats?.total_authors),
              hint: `${formatCount(stats?.total_categories)} categories`
            },
            { label: 'Average SEO score', value: `${stats?.avg_seo_score ?? 0}%`, hint: 'Out of 100' }
          ]}
        />
      </Grid>

      {/* Error State */}
      {error && (
        <Grid size={{ xs: 12 }}>
          <Card>
            <CardContent>
              <Typography color='error'>{error}</Typography>
            </CardContent>
          </Card>
        </Grid>
      )}

      {/* Recent Posts Table */}
      <Grid size={{ xs: 12 }}>
        <Card>
          <CardHeader
            title='Recent posts'
            action={
              <Button
                size='small'
                onClick={() => router.push(`/${locale}/blog/posts`)}
                endIcon={<i className='tabler-arrow-right' />}
              >
                View all
              </Button>
            }
          />
          {loading ? (
            <CardContent>
              <Box display='flex' justifyContent='center' p={4}>
                <CircularProgress />
              </Box>
            </CardContent>
          ) : recentPosts.length === 0 ? (
            <CardContent>
              <Typography color='text.secondary' align='center'>
                No blog posts yet. Create your first post to get started.
              </Typography>
            </CardContent>
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Title</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align='right'>SEO score</TableCell>
                    <TableCell align='right' sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                      Views
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Date</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {recentPosts.slice(0, 5).map(post => (
                    <TableRow
                      key={post.id}
                      hover
                      className='cursor-pointer'
                      onClick={() => router.push(`/${locale}/blog/posts/${post.id}`)}
                    >
                      <TableCell>
                        <Typography className='font-medium' color='text.primary'>
                          {post.title}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={post.status === 'published' ? 'Published' : 'Draft'}
                          color={post.status === 'published' ? 'success' : 'warning'}
                          size='small'
                          variant='tonal'
                        />
                      </TableCell>
                      <TableCell align='right'>
                        <Typography color={getSeoScoreColor(post.seo_score || 0)} className='font-medium'>
                          {post.seo_score != null ? `${post.seo_score}%` : '-'}
                        </Typography>
                      </TableCell>
                      <TableCell align='right' sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                        <Typography>{post.view_count != null ? post.view_count.toLocaleString() : '-'}</Typography>
                      </TableCell>
                      <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                        <Typography variant='body2'>
                          {new Date(post.created_at).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric'
                          })}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Card>
      </Grid>
    </Grid>
  )
}

export default BlogDashboard
