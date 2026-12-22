'use client'

// Component Imports
import ChannelOverview from '@components/dashboard/ChannelOverview'

// Service Imports
import whatsappService from '@/services/whatsapp'

const WADashboard = () => <ChannelOverview channel='whatsapp' load={whatsappService.getOverview} />

export default WADashboard
