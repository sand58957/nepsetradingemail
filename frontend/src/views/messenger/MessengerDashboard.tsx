'use client'

// Component Imports
import ChannelOverview from '@components/dashboard/ChannelOverview'

// Service Imports
import messengerService from '@/services/messenger'

const MessengerDashboard = () => <ChannelOverview channel='messenger' load={messengerService.getOverview} />

export default MessengerDashboard
