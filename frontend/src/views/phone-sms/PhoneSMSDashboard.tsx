'use client'

// Component Imports
import ChannelOverview from '@components/dashboard/ChannelOverview'

// Service Imports
import phoneSmsService from '@/services/phoneSms'

const PhoneSMSDashboard = () => <ChannelOverview channel='phone-sms' load={phoneSmsService.getOverview} />

export default PhoneSMSDashboard
