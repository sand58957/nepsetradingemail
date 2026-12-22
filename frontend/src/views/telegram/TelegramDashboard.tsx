'use client'

// Component Imports
import ChannelOverview from '@components/dashboard/ChannelOverview'

// Service Imports
import telegramService from '@/services/telegram'

const TelegramDashboard = () => <ChannelOverview channel='telegram' load={telegramService.getOverview} />

export default TelegramDashboard
