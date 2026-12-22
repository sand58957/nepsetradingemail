'use client'

// Component Imports
import ChannelCampaigns from '@components/dashboard/ChannelCampaigns'

// Service Imports
import telegramService from '@/services/telegram'

const TelegramCampaignList = () => (
  <ChannelCampaigns channel='telegram' load={telegramService.getCampaigns} remove={telegramService.deleteCampaign} />
)

export default TelegramCampaignList
