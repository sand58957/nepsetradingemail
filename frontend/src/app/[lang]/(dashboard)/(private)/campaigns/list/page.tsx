// Component Imports
import CampaignListTable from '@views/email/campaigns/CampaignListTable'
import OwnCampaignList from '@views/email/campaigns/own/OwnCampaignList'

// Util Imports
import { worksWithSharedEmail } from '@/utils/sharedEmail'

const CampaignListPage = async () => {
  return (await worksWithSharedEmail()) ? <CampaignListTable /> : <OwnCampaignList />
}

export default CampaignListPage
