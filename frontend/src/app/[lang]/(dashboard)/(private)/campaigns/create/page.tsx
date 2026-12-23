// Component Imports
import CreateSharedCampaign from '@views/email/campaigns/CreateSharedCampaign'
import OwnCampaignPage from '@views/email/campaigns/own/OwnCampaignPage'

// Util Imports
import { worksWithSharedEmail } from '@/utils/sharedEmail'

const CreateCampaignPage = async () => {
  return (await worksWithSharedEmail()) ? <CreateSharedCampaign /> : <OwnCampaignPage />
}

export default CreateCampaignPage
