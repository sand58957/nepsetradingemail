'use client'

// Component Imports
import ChannelAnalytics from '@components/dashboard/ChannelAnalytics'

// Service Imports
import messengerService from '@/services/messenger'

const MessengerAnalytics = () => <ChannelAnalytics channel='messenger' load={messengerService.getOverview} />

export default MessengerAnalytics
