'use client'

import { useState, useEffect, useRef } from 'react'

import { useRouter, useParams } from 'next/navigation'

import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import InputAdornment from '@mui/material/InputAdornment'
import CircularProgress from '@mui/material/CircularProgress'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import IconButton from '@mui/material/IconButton'
import Snackbar from '@mui/material/Snackbar'
import Alert from '@mui/material/Alert'

// Component Imports
import PageHeader from '@components/dashboard/PageHeader'

// Util Imports
import { formatDay } from '@components/dashboard/format'

import type { Template, Campaign } from '@/types/email'
import templateService from '@/services/templates'
import campaignService from '@/services/campaigns'

const UPLOAD_CONCURRENCY = 3

const EXT_TO_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  ico: 'image/x-icon'
}

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg'
}

const base64ToFile = (base64: string, mime: string, name: string): File => {
  const bytes = atob(base64)
  const buffer = new ArrayBuffer(bytes.length)
  const view = new Uint8Array(buffer)

  for (let i = 0; i < bytes.length; i++) {
    view[i] = bytes.charCodeAt(i)
  }

  return new File([new Blob([buffer], { type: mime })], name, { type: mime })
}

const getDisplayName = (name: string): string => name.replace(/^\[[^\]]+\]\s*/, '')

const isGalleryTemplate = (t: Template): boolean => /^\[.+\]/.test(t.name)

const isDefaultTemplate = (t: Template): boolean => {
  const defaultNames = [
    'default campaign template',
    'default archive template',
    'sample transactional template',
    'sample visual template'
  ]

  return defaultNames.includes(t.name.toLowerCase())
}

interface TemplateGalleryProps {
  campaignType: string
}

const TemplateGallery = ({ campaignType }: TemplateGalleryProps) => {
  const router = useRouter()
  const { lang } = useParams()
  const locale = (lang as string) || 'en'
  const [activeTab, setActiveTab] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [templates, setTemplates] = useState<Template[]>([])
  const [recentCampaigns, setRecentCampaigns] = useState<Campaign[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingRecent, setLoadingRecent] = useState(false)
  const [loadedRecent, setLoadedRecent] = useState(false)
  const [deleteDialog, setDeleteDialog] = useState<Campaign | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Activate a clickable card via keyboard (Enter / Space) for a11y parity with click.
  const activateOnKey = (handler: () => void) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      handler()
    }
  }

  useEffect(() => {
    const fetchTemplates = async () => {
      setLoading(true)

      try {
        const response = await templateService.getAll()

        setTemplates(response.data || [])
      } catch {
        console.error('Failed to fetch templates')
      } finally {
        setLoading(false)
      }
    }

    fetchTemplates()
  }, [])

  useEffect(() => {
    if (activeTab === 1 && !loadedRecent) {
      const fetchRecent = async () => {
        setLoadingRecent(true)

        try {
          const response = await campaignService.getAll({ per_page: 10 })

          setRecentCampaigns(response.data?.results || [])
        } catch {
          console.error('Failed to fetch recent campaigns')
        } finally {
          setLoadingRecent(false)
          setLoadedRecent(true)
        }
      }

      fetchRecent()
    }
  }, [activeTab, loadedRecent])

  const handleStartFromScratch = () => {
    router.push(`/${locale}/campaigns/create?type=${campaignType}&template=scratch`)
  }

  const handleSelectTemplate = (templateId: number) => {
    router.push(`/${locale}/campaigns/create?type=${campaignType}&template=scratch&from_template=${templateId}`)
  }

  const handleUseRecentCampaign = (campaign: any) => {
    router.push(`/${locale}/campaigns/create?type=${campaignType}&template=scratch&from_campaign=${campaign.id}`)
  }

  const handleDeleteCampaign = async () => {
    if (!deleteDialog) return

    setDeleting(true)

    try {
      await campaignService.delete(deleteDialog.id)
      setRecentCampaigns(prev => prev.filter(c => c.id !== deleteDialog.id))
    } catch {
      console.error('Failed to delete campaign')
    } finally {
      setDeleting(false)
      setDeleteDialog(null)
    }
  }

  const handleUploadTemplate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]

    if (!file) return

    // Reset input so same file can be re-uploaded
    e.target.value = ''

    const fileName = file.name.toLowerCase()

    setUploading(true)
    setUploadProgress('Processing template...')

    try {
      let html = ''

      if (fileName.endsWith('.zip')) {
        const JSZip = (await import('jszip')).default
        const zip = await JSZip.loadAsync(file)
        const files = Object.keys(zip.files)

        const htmlFile = files.find(f => f.toLowerCase().endsWith('.html') || f.toLowerCase().endsWith('.htm'))

        if (!htmlFile) {
          setErrorMsg('No HTML file found in the ZIP archive. Please include an .html or .htm file.')

          return
        }

        html = await zip.files[htmlFile].async('string')

        const imageFiles = files.filter(f => {
          const ext = f.toLowerCase()

          return (
            ext.endsWith('.png') ||
            ext.endsWith('.jpg') ||
            ext.endsWith('.jpeg') ||
            ext.endsWith('.gif') ||
            ext.endsWith('.svg') ||
            ext.endsWith('.webp') ||
            ext.endsWith('.ico')
          )
        })

        for (let i = 0; i < imageFiles.length; i += UPLOAD_CONCURRENCY) {
          const chunk = imageFiles.slice(i, i + UPLOAD_CONCURRENCY)

          setUploadProgress(
            `Uploading images ${i + 1}-${Math.min(i + UPLOAD_CONCURRENCY, imageFiles.length)} of ${imageFiles.length}...`
          )

          const results = await Promise.allSettled(
            chunk.map(async imgPath => {
              const imgData = await zip.files[imgPath].async('blob')
              const ext = imgPath.split('.').pop()?.toLowerCase() || 'png'
              const mime = EXT_TO_MIME[ext] || 'image/png'
              const imgFileName = imgPath.split('/').pop() || imgPath
              const imageFile = new File([imgData], imgFileName, { type: mime })

              const result = await templateService.uploadMedia(imageFile)

              return { imgPath, imgFileName, url: result.data.url }
            })
          )

          for (const result of results) {
            if (result.status === 'fulfilled') {
              const { imgPath, imgFileName, url } = result.value
              const escapedPath = imgPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
              const escapedName = imgFileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

              html = html.replace(new RegExp(escapedPath, 'g'), url)

              // Capture the surrounding quotes in groups instead of a lookbehind/lookahead —
              // lookbehind throws a SyntaxError on Safari/iOS < 16.4, failing the whole upload.
              html = html.replace(new RegExp(`(["'])([^"']*/)?${escapedName}(["'])`, 'g'), `$1${url}$3`)
            } else {
              console.error('Failed to upload image:', result.reason)
            }
          }
        }
      } else {
        html = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader()

          reader.onload = event => {
            const content = event.target?.result as string

            if (content) resolve(content)
            else reject(new Error('Empty file'))
          }

          reader.onerror = reject
          reader.readAsText(file)
        })

        const base64Regex = /data:(image\/[a-z+]+);base64,([A-Za-z0-9+/=]+)/g
        const matches = [...html.matchAll(base64Regex)]

        for (let i = 0; i < matches.length; i += UPLOAD_CONCURRENCY) {
          const chunk = matches.slice(i, i + UPLOAD_CONCURRENCY)

          setUploadProgress(
            `Uploading images ${i + 1}-${Math.min(i + UPLOAD_CONCURRENCY, matches.length)} of ${matches.length}...`
          )

          const results = await Promise.allSettled(
            chunk.map(async ([fullMatch, mime, base64Data], idx) => {
              const ext = MIME_TO_EXT[mime] || 'png'
              const imageFile = base64ToFile(base64Data, mime, `image-${i + idx}.${ext}`)
              const result = await templateService.uploadMedia(imageFile)

              return { fullMatch, url: result.data.url }
            })
          )

          for (const result of results) {
            if (result.status === 'fulfilled') {
              html = html.replace(result.value.fullMatch, result.value.url)
            } else {
              // Keep original base64 if upload fails
              console.error('Failed to upload embedded image:', result.reason)
            }
          }
        }
      }

      sessionStorage.setItem('campaign_email_html_upload', html)
      router.push(`/${locale}/campaigns/create?type=${campaignType}&template=scratch&from_upload=true`)
    } catch (err) {
      console.error('Failed to process template file:', err)
      setErrorMsg('Failed to process the template file. Please try again.')
    } finally {
      setUploading(false)
      setUploadProgress('')
    }
  }

  // Only show user-created templates (exclude gallery templates and default Listmonk templates)
  const userTemplates = templates.filter(t => !isGalleryTemplate(t) && !isDefaultTemplate(t))

  const filteredUserTemplates = userTemplates.filter(t =>
    searchQuery ? t.name.toLowerCase().includes(searchQuery.toLowerCase()) : true
  )

  const TemplateCard = ({ template }: { template: Template }) => {
    const displayName = getDisplayName(template.name)

    return (
      <Card
        role='button'
        tabIndex={0}
        aria-label={`Use template ${displayName}`}
        sx={{
          cursor: 'pointer',
          '&:hover': { boxShadow: 6, transform: 'translateY(-2px)' },
          '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: 2 },
          transition: 'all 0.2s'
        }}
        onClick={() => handleSelectTemplate(template.id)}
        onKeyDown={activateOnKey(() => handleSelectTemplate(template.id))}
      >
        <Box
          sx={{
            height: 220,
            bgcolor: 'action.hover',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            position: 'relative'
          }}
        >
          {template.body ? (
            <iframe
              srcDoc={template.body}
              sandbox=''
              loading='lazy'
              style={{
                width: '600px',
                height: '800px',
                transform: 'scale(0.35)',
                transformOrigin: 'top center',
                position: 'absolute',
                top: 0,
                left: '50%',
                marginLeft: '-300px',
                pointerEvents: 'none',
                border: 'none'
              }}
              title={`Preview of ${displayName}`}
            />
          ) : (
            <i className='tabler-mail text-[40px]' style={{ color: 'var(--mui-palette-text-disabled)' }} />
          )}
        </Box>
        <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
          <Typography variant='body2' fontWeight={500} noWrap>
            {displayName}
          </Typography>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className='flex flex-col gap-4'>
      <PageHeader
        channel='email'
        title='Choose a design'
        back={{ label: 'Campaigns', href: `/${locale}/campaigns/list` }}
      />
      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Tabs
          value={activeTab}
          onChange={(_, v) => setActiveTab(v)}
          sx={{
            '& .MuiTab-root': { textTransform: 'none', fontWeight: 500, fontSize: '0.9rem' }
          }}
        >
          <Tab
            label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                Template gallery
                <i className='tabler-layout-grid text-[16px]' />
              </Box>
            }
          />
          <Tab label='Recent emails' />
        </Tabs>
      </Box>

      {activeTab === 0 && (
        <Box>
          {userTemplates.length > 0 && (
            <Box sx={{ maxWidth: 400, mb: 3 }}>
              <TextField
                fullWidth
                size='small'
                placeholder='Search your templates...'
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position='start'>
                      <i className='tabler-search text-[18px]' />
                    </InputAdornment>
                  )
                }}
              />
            </Box>
          )}

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)', lg: 'repeat(4, 1fr)' },
              gap: 3
            }}
          >
            <Card
              role='button'
              tabIndex={0}
              aria-label='Start from scratch'
              sx={{
                cursor: 'pointer',
                '&:hover': { boxShadow: 6, transform: 'translateY(-2px)' },
                '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: 2 },
                transition: 'all 0.2s',
                overflow: 'hidden',
                borderRadius: 3
              }}
              onClick={handleStartFromScratch}
              onKeyDown={activateOnKey(handleStartFromScratch)}
            >
              <Box
                sx={{
                  bgcolor: 'action.hover',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'column',
                  gap: 2,
                  py: 5,
                  px: 3
                }}
              >
                <Box
                  sx={{
                    width: 56,
                    height: 56,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <i
                    className='tabler-layout-dashboard text-[40px]'
                    style={{ color: 'var(--mui-palette-primary-main)' }}
                  />
                </Box>
                <Typography variant='subtitle1' fontWeight={700} sx={{ color: 'text.primary' }}>
                  Start from scratch
                </Typography>
                <Typography variant='body2' color='text.secondary' sx={{ textAlign: 'center', lineHeight: 1.5 }}>
                  Create a custom design or
                  <br />
                  use ready-made blocks.
                </Typography>
                <Button
                  variant='contained'
                  sx={{
                    mt: 1,
                    px: 5,
                    py: 1,
                    borderRadius: 2,
                    textTransform: 'none',
                    fontWeight: 600,
                    fontSize: '0.95rem'
                  }}
                  onClick={e => {
                    e.stopPropagation()
                    handleStartFromScratch()
                  }}
                >
                  Choose
                </Button>
              </Box>
            </Card>

            <Card
              role='button'
              tabIndex={uploading ? -1 : 0}
              aria-label='Upload email template (.html, .htm or .zip)'
              aria-disabled={uploading}
              sx={{
                border: '2px dashed',
                borderColor: uploading ? 'primary.main' : 'divider',
                cursor: uploading ? 'default' : 'pointer',
                '&:hover': uploading
                  ? {}
                  : { borderColor: 'primary.main', boxShadow: 4, transform: 'translateY(-2px)' },
                '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: 2 },
                transition: 'all 0.2s',
                opacity: uploading ? 0.8 : 1
              }}
              onClick={() => !uploading && fileInputRef.current?.click()}
              onKeyDown={activateOnKey(() => !uploading && fileInputRef.current?.click())}
            >
              <Box
                sx={{
                  height: 220,
                  bgcolor: 'action.hover',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'column',
                  gap: 1.5
                }}
              >
                {uploading ? (
                  <>
                    <CircularProgress size={48} />
                    <Typography variant='body2' color='primary.main' fontWeight={500} textAlign='center' px={2}>
                      {uploadProgress}
                    </Typography>
                  </>
                ) : (
                  <>
                    <Box
                      sx={{
                        width: 64,
                        height: 64,
                        borderRadius: 2,
                        bgcolor: 'action.hover',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <i className='tabler-upload text-[32px]' style={{ color: 'var(--mui-palette-primary-main)' }} />
                    </Box>
                    <Typography variant='body2' color='text.secondary' fontWeight={500}>
                      .html, .htm or .zip file
                    </Typography>
                  </>
                )}
              </Box>
              <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 }, textAlign: 'center' }}>
                <Typography variant='subtitle2' fontWeight={600}>
                  {uploading ? 'Processing...' : 'Upload email template'}
                </Typography>
                <Typography variant='caption' color='text.secondary'>
                  Import HTML or ZIP with images
                </Typography>
              </CardContent>
            </Card>

            <input
              ref={fileInputRef}
              type='file'
              accept='.html,.htm,.zip'
              style={{ display: 'none' }}
              onChange={handleUploadTemplate}
            />

            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4, gridColumn: '1 / -1' }}>
                <CircularProgress size={24} />
              </Box>
            ) : (
              filteredUserTemplates.map(template => <TemplateCard key={`user-${template.id}`} template={template} />)
            )}
          </Box>
        </Box>
      )}

      {activeTab === 1 && (
        <Box>
          {loadingRecent ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          ) : recentCampaigns.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 8 }}>
              <Typography color='text.secondary'>No recent campaigns found.</Typography>
            </Box>
          ) : (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)', lg: 'repeat(4, 1fr)' },
                gap: 3
              }}
            >
              {recentCampaigns.map(campaign => (
                <Card
                  key={campaign.id}
                  role='button'
                  tabIndex={0}
                  aria-label={`Use campaign ${campaign.name} as a template`}
                  sx={{
                    cursor: 'pointer',
                    position: 'relative',
                    '&:hover': { boxShadow: 4 },

                    // Reveal delete on hover (desktop) AND focus-within (keyboard); always
                    // visible on touch (xs) where there is no hover.
                    '&:hover .delete-btn, &:focus-within .delete-btn': { opacity: 1 },
                    '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: 2 },
                    transition: 'box-shadow 0.2s'
                  }}
                  onClick={() => handleUseRecentCampaign(campaign)}
                  onKeyDown={activateOnKey(() => handleUseRecentCampaign(campaign))}
                >
                  <IconButton
                    className='delete-btn'
                    size='small'
                    aria-label={`Delete campaign ${campaign.name}`}
                    sx={{
                      position: 'absolute',
                      top: 6,
                      right: 6,
                      zIndex: 2,
                      opacity: { xs: 1, md: 0 },
                      transition: 'opacity 0.2s',
                      bgcolor: 'background.paper',
                      boxShadow: 2,
                      '&:hover': { bgcolor: 'error.lightOpacity', color: 'error.main' }
                    }}
                    onClick={e => {
                      e.stopPropagation()
                      setDeleteDialog(campaign)
                    }}
                  >
                    <i className='tabler-trash text-[16px]' />
                  </IconButton>
                  <Box
                    sx={{
                      height: 180,
                      bgcolor: 'action.hover',
                      overflow: 'hidden',
                      position: 'relative'
                    }}
                  >
                    {campaign.body ? (
                      <iframe
                        srcDoc={campaign.body}
                        sandbox=''
                        style={{
                          width: '200%',
                          height: '360px',
                          border: 'none',
                          transform: 'scale(0.5)',
                          transformOrigin: 'top left',
                          pointerEvents: 'none'
                        }}
                        title={campaign.name}
                      />
                    ) : (
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                        <i className='tabler-mail text-[40px]' style={{ color: 'var(--mui-palette-text-disabled)' }} />
                      </Box>
                    )}
                  </Box>
                  <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
                    <Typography variant='body2' fontWeight={500} noWrap>
                      {campaign.name}
                    </Typography>
                    <Typography variant='caption' color='text.secondary'>
                      {campaign.status} &middot; {formatDay(campaign.created_at)}
                    </Typography>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
        </Box>
      )}

      <Dialog open={!!deleteDialog} onClose={() => setDeleteDialog(null)} maxWidth='xs' fullWidth>
        <DialogTitle>Delete campaign</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete <strong>{deleteDialog?.name}</strong>? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialog(null)} color='secondary' disabled={deleting}>
            Cancel
          </Button>
          <Button
            variant='contained'
            color='error'
            onClick={handleDeleteCampaign}
            disabled={deleting}
            startIcon={deleting ? <CircularProgress size={16} /> : <i className='tabler-trash' />}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={!!errorMsg}
        autoHideDuration={6000}
        onClose={() => setErrorMsg('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity='error' onClose={() => setErrorMsg('')} variant='filled' sx={{ width: '100%' }}>
          {errorMsg}
        </Alert>
      </Snackbar>
    </div>
  )
}

export default TemplateGallery
