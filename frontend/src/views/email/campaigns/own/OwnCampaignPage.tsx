'use client'

// Next Imports
import { useParams, useSearchParams } from 'next/navigation'

// MUI Imports
import CircularProgress from '@mui/material/CircularProgress'

// Component Imports
import LoadError from '@components/dashboard/LoadError'
import PageHeader from '@components/dashboard/PageHeader'
import CampaignForm from './CampaignForm'
import CampaignReport from './CampaignReport'

// Hook Imports
import useLoad from '@/hooks/useLoad'

// Service Imports
import automationService from '@/services/automation'
import ownCampaignService from '@/services/ownCampaigns'
import templateService from '@/services/templates'

/** One campaign of a customer: the form while it is a draft, and how it is doing after that */
const OwnCampaignPage = ({ id }: { id?: number }) => {
  // Hooks
  const { lang } = useParams()
  const searchParams = useSearchParams()
  const locale = String(lang)
  const template = Number(searchParams.get('template'))

  const { data, setData, failed, reload } = useLoad(async () => {
    const [options, campaign, start] = await Promise.all([
      automationService.getOptions(),
      id ? ownCampaignService.getById(id) : null,
      template ? templateService.getById(template) : null
    ])

    return {
      options,
      campaign,
      start: start && {
        subject: start.data.subject,
        kind: 'html' as const,
        html: start.data.body,
        design: start.data.design
      }
    }
  })

  if (failed) {
    return (
      <div className='flex flex-col gap-6'>
        <PageHeader channel='email' title='Campaign' back={{ label: 'Campaigns', href: `/${locale}/campaigns/list` }} />
        <LoadError onRetry={reload} message='We couldn’t load this campaign. It may have been deleted.' />
      </div>
    )
  }

  if (!data) {
    return (
      <div className='flex justify-center p-16'>
        <CircularProgress aria-label='Loading' />
      </div>
    )
  }

  const { options, campaign, start } = data

  if (campaign && campaign.status !== 'draft') {
    return (
      <CampaignReport
        campaign={campaign}
        locale={locale}
        onChange={changed => setData(current => current && { ...current, campaign: changed })}
      />
    )
  }

  return (
    <CampaignForm
      saved={campaign}
      start={start ?? undefined}
      options={options}
      locale={locale}
      onSent={sent => setData(current => current && { ...current, campaign: sent })}
    />
  )
}

export default OwnCampaignPage
