// React Imports
import { useState } from 'react'

// Next Imports
import Link from 'next/link'

// MUI Imports
import Slider from '@mui/material/Slider'

// Third-party Imports
import classnames from 'classnames'

// Component Imports
import RidgeLines from '@components/layout/shared/RidgeLines'

// Hook Imports
import { useSectionInView } from '@/hooks/useSectionInView'

// Data Imports
import { GROWING_BUSINESS_MAX_SUBSCRIBERS, paidPrice, planPricing, subscriberTiers } from '@/data/landingPlans'

// Styles Imports
import homeStyles from './home.module.css'
import styles from './styles.module.css'
import frontCommonStyles from '@views/front-pages/styles.module.css'

interface PlanDef {
  title: string
  tagline: string
  badge?: string
  getPrice: (tier: number, annual: boolean) => { display: string; perMonth?: boolean; sub: string }
  buttonText: string
  highlight: boolean
  features: string[]
  sectionTitle?: string
}

// Feature lists name only what the product configures for each plan
// (/api/public/plan-limits) and actually has. The previous lists were copied from
// another email tool's pricing page and promised a website builder, an AI writing
// assistant, surveys, social posting, a dedicated IP and "15% off Google
// Workspace", none of which exist here.
const plans: PlanDef[] = [
  {
    title: 'Enterprise',
    tagline: 'For large organizations with more than 200,000 subscribers.',
    getPrice: () => ({ display: 'Let’s talk', sub: 'Priced for your list' }),
    buttonText: 'Contact us',
    highlight: false,
    features: [
      'More than 200,000 subscribers',
      'All five channels',
      'Unlimited user seats',
      'Pricing agreed with our team'
    ],
    sectionTitle: 'Everything in Advanced, plus'
  },
  {
    title: 'Advanced',
    tagline: 'All five channels, for up to 200,000 subscribers.',
    badge: 'Best value',
    getPrice: (tier, annual) => paidPrice(planPricing['Advanced'][tier] || 4200, annual),
    // Nobody arriving from search has a plan to upgrade from.
    buttonText: 'Start with Advanced',
    highlight: true,
    features: ['Up to 200,000 subscribers', 'Adds SMS and Facebook Messenger', 'Unlimited user seats'],
    sectionTitle: 'Everything in Growing Business, plus'
  },
  {
    title: 'Growing Business',
    tagline: 'Adds WhatsApp, for up to 50,000 subscribers.',
    getPrice: (tier, annual) => {
      // The plan stops at 50,000 subscribers, so there is no Growing Business
      // price for a bigger list; the slider used to invent one up to 200,000.
      if (tier > GROWING_BUSINESS_MAX_SUBSCRIBERS) {
        return { display: '50,000 max', sub: 'Choose Advanced for a bigger list' }
      }

      return paidPrice(planPricing['Growing Business'][tier] || 1750, annual)
    },
    // Nobody arriving from search has a plan to upgrade from.
    buttonText: 'Start with Growing Business',
    highlight: false,
    features: ['Up to 50,000 subscribers', 'Unlimited monthly emails', 'Adds WhatsApp campaigns', '3 user seats'],
    sectionTitle: 'Everything in Free, plus'
  },
  {
    title: 'Free',
    tagline: 'Get started free with up to 500 subscribers.',
    getPrice: () => ({
      display: 'NPR 0',
      sub: 'No card required'
    }),
    // "Current plan" told a signed-out visitor they were already on it.
    buttonText: 'Get started free',
    highlight: false,
    features: [
      'Up to 500 subscribers',
      '12,000 emails a month',
      'Email and Telegram campaigns',
      'Email templates and automations',
      '1 user seat'
    ],
    sectionTitle: 'Includes'
  }
]

// `pageTitle` is for /pricing, where this section is the page and its heading is the h1.
const PricingPlan = ({ pageTitle }: { pageTitle?: string }) => {
  // States
  const [isAnnual, setIsAnnual] = useState(true)
  const [sliderValue, setSliderValue] = useState(0)

  // Hooks
  const ref = useSectionInView<HTMLElement>()

  const currentTier = subscriberTiers[sliderValue]

  return (
    <section
      id='pricing-plans'
      ref={ref}
      className={
        pageTitle
          ? classnames(styles.section, frontCommonStyles.layoutSpacing)
          : classnames(homeStyles.section, homeStyles.sectionBand)
      }
    >
      {pageTitle ? (
        <h1 className={styles.title}>{pageTitle}</h1>
      ) : (
        <>
          <p className={homeStyles.eyebrow}>Pricing</p>
          <h2 className={homeStyles.heading}>Pay for the size of your list</h2>
        </>
      )}
      <p className={pageTitle ? styles.lede : homeStyles.lede}>
        Set your subscriber count to see your price. Every plan includes email campaigns, templates and automations.
      </p>

      <div className={styles.priceControls} data-on-band={pageTitle ? undefined : ''}>
        <div className={styles.priceSlider}>
          <p>
            <strong>{currentTier.label}</strong> subscribers
          </p>
          <Slider
            aria-label='Subscriber count'
            value={sliderValue}
            min={0}
            max={subscriberTiers.length - 1}
            step={1}
            onChange={(_, val) => setSliderValue(val as number)}
            getAriaValueText={value => `${subscriberTiers[value].label} subscribers`}
            valueLabelDisplay='off'
            sx={{
              color: 'var(--nf-action)',
              blockSize: 8,
              '& .MuiSlider-thumb': {
                inlineSize: 26,
                blockSize: 26,
                border: '6px solid var(--nf-action)',
                backgroundColor: '#fff'
              },
              '& .MuiSlider-rail': { backgroundColor: 'var(--nf-line-strong)', opacity: 1 }
            }}
          />
        </div>
        <div className={styles.billing} role='group' aria-label='Billing period'>
          <button type='button' aria-pressed={!isAnnual} onClick={() => setIsAnnual(false)}>
            Monthly
          </button>
          <button type='button' aria-pressed={isAnnual} onClick={() => setIsAnnual(true)}>
            Yearly, save up to 15%
          </button>
        </div>
      </div>

      {/* Shown cheapest first. `plans` is authored most-expensive first so each
            entry's "Everything in <tier>, plus" line refers to the one after it;
            reversing here fixes the reading order without disturbing that. */}
      <div className={styles.plans}>
        {[...plans].reverse().map(plan => {
          const price = plan.getPrice(currentTier.subscribers, isAnnual)

          return (
            <article key={plan.title} className={classnames(styles.plan, { [styles.planHighlight]: plan.highlight })}>
              {plan.highlight && <RidgeLines className={styles.planLines} />}
              <h3 className={styles.planName}>
                {plan.title}
                {plan.badge && <span className={styles.planBadge}>{plan.badge}</span>}
              </h3>
              <p className={styles.planTagline}>{plan.tagline}</p>
              <p className={styles.planPrice}>
                {price.display}
                {price.perMonth && <small>/month</small>}
              </p>
              <p className={styles.planSub}>{price.sub}</p>
              <Link
                href={plan.title === 'Enterprise' ? '/#contact-us' : '/register'}
                className={classnames(styles.button, plan.highlight ? styles.buttonPrimary : styles.buttonSecondary)}
              >
                {plan.buttonText}
              </Link>
              <p className={styles.planIncludes}>{plan.sectionTitle}</p>
              <ul className={styles.planFeatures}>
                {plan.features.map(feature => (
                  <li key={feature}>
                    <i className='tabler-check' aria-hidden='true' />
                    {feature}
                  </li>
                ))}
              </ul>
            </article>
          )
        })}
      </div>

      <p className={styles.priceNote}>
        Prices are in Nepali rupees. Our team sets up paid plans after you sign up, so contact us to upgrade. SMS
        messages go through your own Aakash SMS account, and you pay Aakash SMS for them.
      </p>
    </section>
  )
}

export default PricingPlan
