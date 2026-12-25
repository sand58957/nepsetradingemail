// Next Imports
import type { MetadataRoute } from 'next'

// What a phone shows when someone adds the site to their home screen
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Nepal Fillings',
    short_name: 'Nepal Fillings',
    description: 'Send email, SMS, WhatsApp, Telegram and Messenger campaigns to customers in Nepal.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#1a56e8',
    icons: [
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
      { src: '/images/logo.png', sizes: '512x512', type: 'image/png' }
    ]
  }
}
