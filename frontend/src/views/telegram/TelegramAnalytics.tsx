'use client'

// Component Imports
import ChannelAnalytics from '@components/dashboard/ChannelAnalytics'

// Service Imports
import telegramService from '@/services/telegram'

const TelegramAnalytics = () => <ChannelAnalytics channel='telegram' load={telegramService.getOverview} />

export default TelegramAnalytics
