'use client'

// Component Imports
import ChannelCampaigns from '@components/dashboard/ChannelCampaigns'

// Service Imports
import phoneSmsService from '@/services/phoneSms'

const PhoneSMSCampaignList = () => (
  <ChannelCampaigns channel='phone-sms' load={phoneSmsService.getCampaigns} remove={phoneSmsService.deleteCampaign} />
)

export default PhoneSMSCampaignList
