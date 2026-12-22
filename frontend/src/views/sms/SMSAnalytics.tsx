'use client'

// Component Imports
import ChannelAnalytics from '@components/dashboard/ChannelAnalytics'

// Service Imports
import smsService from '@/services/sms'

const SMSAnalytics = () => <ChannelAnalytics channel='sms' load={smsService.getOverview} />

export default SMSAnalytics
