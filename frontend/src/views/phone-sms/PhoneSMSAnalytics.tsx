'use client'

// Component Imports
import ChannelAnalytics from '@components/dashboard/ChannelAnalytics'

// Service Imports
import phoneSmsService from '@/services/phoneSms'

const PhoneSMSAnalytics = () => <ChannelAnalytics channel='phone-sms' load={phoneSmsService.getOverview} />

export default PhoneSMSAnalytics
