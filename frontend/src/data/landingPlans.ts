// Imports
import { channelById } from './landingChannels'
import type { ChannelId } from './landingChannels'

// Plan prices in NPR. The price finder at the top of the homepage and the pricing
// section both read from here, so they can't disagree.

export const subscriberTiers = [
  { subscribers: 500, label: '500' },
  { subscribers: 1500, label: '1,500' },
  { subscribers: 2500, label: '2,500' },
  { subscribers: 5000, label: '5,000' },
  { subscribers: 10000, label: '10,000' },
  { subscribers: 15000, label: '15,000' },
  { subscribers: 20000, label: '20,000' },
  { subscribers: 30000, label: '30,000' },
  { subscribers: 50000, label: '50,000' },
  { subscribers: 100000, label: '100,000' },
  { subscribers: 150000, label: '150,000' },
  { subscribers: 200000, label: '200,000' }
]

export const FREE_MAX_SUBSCRIBERS = 500
export const GROWING_BUSINESS_MAX_SUBSCRIBERS = 50000
export const ADVANCED_MAX_SUBSCRIBERS = 200000

export type PaidPlan = 'Growing Business' | 'Advanced'

// Monthly price per subscriber tier for each plan
export const planPricing: Record<PaidPlan, Record<number, number>> = {
  Advanced: {
    500: 4200,
    1500: 5500,
    2500: 7500,
    5000: 10500,
    10000: 16800,
    15000: 26800,
    20000: 33600,
    30000: 46900,
    50000: 67200,
    100000: 107600,
    150000: 147000,
    200000: 186500
  },
  'Growing Business': {
    500: 1750,
    1500: 2350,
    2500: 3100,
    5000: 4700,
    10000: 8700,
    15000: 14700,
    20000: 17500,
    30000: 25200,
    50000: 37800
    // No prices above 50,000: that is the plan's subscriber limit.
  }
}

// Fixed locale: a visitor's own could format the server's and the browser's numbers
// differently, which React reports as a hydration error.
export const npr = (amount: number) => `NPR ${amount.toLocaleString('en-US')}`

export const paidPrice = (base: number, annual: boolean) => {
  const price = annual ? Math.round(base * 0.85) : base

  return {
    display: npr(price),
    perMonth: true,
    sub: annual ? `${npr(price * 12)} billed yearly` : 'Billed monthly'
  }
}

export type FoundPlan = {
  plan: 'Free' | PaidPlan | 'Enterprise'
  display: string
  perMonth?: boolean
  sub: string
}

/** The cheapest plan that includes a channel for a list of this size */
export const findPlan = (channel: ChannelId, subscribers: number, annual: boolean): FoundPlan => {
  const startsOn = channelById[channel].plan

  if (subscribers > ADVANCED_MAX_SUBSCRIBERS) {
    return { plan: 'Enterprise', display: 'Let’s talk', sub: 'Priced for your list' }
  }

  if (startsOn === 'Free' && subscribers <= FREE_MAX_SUBSCRIBERS) {
    return { plan: 'Free', display: 'NPR 0', sub: 'No card required' }
  }

  const plan =
    startsOn !== 'Advanced' && subscribers <= GROWING_BUSINESS_MAX_SUBSCRIBERS ? 'Growing Business' : 'Advanced'

  return { plan, ...paidPrice(planPricing[plan][subscribers], annual) }
}
