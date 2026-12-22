'use client'

// Component Imports
import ChannelCampaigns from '@components/dashboard/ChannelCampaigns'

// Service Imports
import messengerService from '@/services/messenger'

const MessengerCampaignList = () => (
  <ChannelCampaigns channel='messenger' load={messengerService.getCampaigns} remove={messengerService.deleteCampaign} />
)

export default MessengerCampaignList
