'use client'

// Component Imports
import ChannelCampaigns from '@components/dashboard/ChannelCampaigns'

// Service Imports
import whatsappService from '@/services/whatsapp'

const WACampaignList = () => (
  <ChannelCampaigns channel='whatsapp' load={whatsappService.getCampaigns} remove={whatsappService.deleteCampaign} />
)

export default WACampaignList
