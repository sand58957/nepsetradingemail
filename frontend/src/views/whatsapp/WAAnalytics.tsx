'use client'

// Component Imports
import ChannelAnalytics from '@components/dashboard/ChannelAnalytics'

// Service Imports
import whatsappService from '@/services/whatsapp'

const WAAnalytics = () => <ChannelAnalytics channel='whatsapp' load={whatsappService.getOverview} />

export default WAAnalytics
