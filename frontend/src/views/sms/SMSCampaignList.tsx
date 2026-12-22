'use client'

// Component Imports
import ChannelCampaigns from '@components/dashboard/ChannelCampaigns'

// Service Imports
import smsService from '@/services/sms'

const SMSCampaignList = () => (
  <ChannelCampaigns channel='sms' load={smsService.getCampaigns} remove={smsService.deleteCampaign} />
)

export default SMSCampaignList
