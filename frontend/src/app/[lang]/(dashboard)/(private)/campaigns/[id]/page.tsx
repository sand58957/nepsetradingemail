// Component Imports
import CampaignDetail from '@views/email/campaigns/CampaignDetail'
import OwnCampaignPage from '@views/email/campaigns/own/OwnCampaignPage'

// Util Imports
import { worksWithSharedEmail } from '@/utils/sharedEmail'

const CampaignDetailPage = async (props: { params: Promise<{ id: string }> }) => {
  const { id } = await props.params

  return (await worksWithSharedEmail()) ? <CampaignDetail id={id} /> : <OwnCampaignPage key={id} id={Number(id)} />
}

export default CampaignDetailPage
