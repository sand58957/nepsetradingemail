'use client'

// React Imports
import { useEffect } from 'react'

// Next Imports
import dynamic from 'next/dynamic'

// Component Imports — HeroSection is above-the-fold, eager-load
import FreeTickets from './FreeTickets'
import HeroSection from './HeroSection'
import SideNav from './SideNav'
import { useSettings } from '@core/hooks/useSettings'

// Styles Imports
import styles from './home.module.css'

// Below-the-fold sections lazy-loaded so they don't bloat the initial JS bundle.
// SSR stays on by default for SEO; only the JS chunk is deferred.
const Promos = dynamic(() => import('./Promos'))
const Ideas = dynamic(() => import('./Ideas'))
const ChannelCards = dynamic(() => import('./ChannelCards'))
const UsefulFeature = dynamic(() => import('./UsefulFeature'))
// CustomerReviews (nine named brands with ratings and logos) and OurTeam ("Payment
// Partners" logos) were removed: there was no permission or payment integration
// behind either.
const Toolkit = dynamic(() => import('./Toolkit'))
const Pricing = dynamic(() => import('./Pricing'))
const Faqs = dynamic(() => import('./Faqs'))
const ContactUs = dynamic(() => import('./ContactUs'))
const GetStarted = dynamic(() => import('./GetStarted'))

const LandingPageWrapper = () => {
  // Hooks
  const { updatePageSettings } = useSettings()

  // For Page specific settings
  useEffect(() => {
    return updatePageSettings({
      skin: 'default'
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className={styles.page}>
      <SideNav />
      <div className={styles.content}>
        <HeroSection />
        <FreeTickets />
        <Promos />
        <Ideas />
        <ChannelCards />
        <UsefulFeature />
        <Toolkit />
        <Pricing />
        <Faqs />
        <ContactUs />
        <GetStarted />
      </div>
    </div>
  )
}

export default LandingPageWrapper
