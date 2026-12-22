'use client'

// Component Imports
import ChannelOverview from '@components/dashboard/ChannelOverview'

// Service Imports
import smsService from '@/services/sms'

const SMSDashboard = () => (
  <ChannelOverview channel='sms' load={smsService.getOverview} loadCredits={smsService.getCreditBalance} />
)

export default SMSDashboard
