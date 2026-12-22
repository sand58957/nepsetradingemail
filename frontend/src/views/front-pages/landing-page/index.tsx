'use client'

// React Imports
import { useEffect } from 'react'

// Next Imports
import dynamic from 'next/dynamic'

// Component Imports — HeroSection is above-the-fold, eager-load
import HeroSection from './HeroSection'
import { useSettings } from '@core/hooks/useSettings'

// Below-the-fold sections lazy-loaded so they don't bloat the initial JS bundle.
// SSR stays on by default for SEO; only the JS chunk is deferred.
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
    <>
      <HeroSection />
      <UsefulFeature />
      <Toolkit />
      <Pricing />
      <Faqs />
      <ContactUs />
      <GetStarted />
    </>
  )
}

export default LandingPageWrapper
