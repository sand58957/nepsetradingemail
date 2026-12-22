'use client'

// Third-party Imports
import classnames from 'classnames'

// Component Imports
import Faqs from '../landing-page/Faqs'

// Styles Imports
import frontCommonStyles from '../styles.module.css'

// The homepage FAQ, marked as a client component for the same reason as NprPricing.
// The homepage sets its own page margins; here the questions line up with the plans.
const PricingFaqs = () => (
  <div className={classnames(frontCommonStyles.layoutSpacing, 'pbe-16')}>
    <Faqs />
  </div>
)

export default PricingFaqs
