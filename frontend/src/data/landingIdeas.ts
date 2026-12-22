// Imports
import type { ChannelId } from './landingChannels'

// Sample messages for the homepage, by kind of business. All made up: no real shop,
// person or order. Each one is short enough to fit a phone's lock screen.

export type Idea = {
  title: string
  channel: ChannelId
  when: string
  text: string
}

export type Business = {
  id: 'shops' | 'restaurants' | 'clinics' | 'schools' | 'travel' | 'trading'
  label: string
  icon: string
  sender: string
  headline: string
  summary: string
  ideas: Idea[]
}

export const businesses: Business[] = [
  {
    id: 'shops',
    label: 'Shops',
    icon: 'tabler-shopping-bag',
    sender: 'Your shop',
    headline: 'Bring people back to the shop',
    summary: 'New stock, festival offers and orders that are ready to collect.',
    ideas: [
      {
        title: 'Weekend sale',
        channel: 'sms',
        when: 'on Friday morning',
        text: '20% off all shawls this weekend. Show this SMS at the counter.'
      },
      {
        title: 'Order ready',
        channel: 'whatsapp',
        when: 'as soon as it’s packed',
        text: 'Namaste! Your order is ready to collect from 4 PM today.'
      },
      {
        title: 'Festival collection',
        channel: 'email',
        when: 'two weeks before Dashain',
        text: 'Our Dashain collection: a first look for subscribers'
      },
      {
        title: 'Back in stock',
        channel: 'messenger',
        when: 'the day it arrives',
        text: 'Size 40 is back in stock. Shall we keep a pair for you?'
      }
    ]
  },
  {
    id: 'restaurants',
    label: 'Restaurants',
    icon: 'tabler-tools-kitchen-2',
    sender: 'Your restaurant',
    headline: 'Fill tables on a quiet day',
    summary: 'Lunch offers, bookings and festival opening hours.',
    ideas: [
      {
        title: 'Table booked',
        channel: 'whatsapp',
        when: 'right after they book',
        text: 'Your table for 4 is booked for Friday at 7 PM. See you then!'
      },
      {
        title: 'Lunch offer',
        channel: 'sms',
        when: 'on weekdays at 11 AM',
        text: 'Today’s thali is Rs 350 until 2 PM. Eat here or take it away.'
      },
      {
        title: 'New menu',
        channel: 'email',
        when: 'when the menu changes',
        text: 'The new momo menu is here, with three fillings to try'
      },
      {
        title: 'Festival hours',
        channel: 'telegram',
        when: 'a week before Tihar',
        text: 'We’re open on all five days of Tihar, 10 AM to 9 PM.'
      }
    ]
  },
  {
    id: 'clinics',
    label: 'Clinics',
    icon: 'tabler-stethoscope',
    sender: 'Your clinic',
    headline: 'Have fewer missed appointments',
    summary: 'Reminders, reports and closing days, before anyone has to call.',
    ideas: [
      {
        title: 'Appointment reminder',
        channel: 'sms',
        when: 'the day before',
        text: 'Reminder: your appointment is tomorrow at 2:30 PM. Call us to change it.'
      },
      {
        title: 'Report ready',
        channel: 'whatsapp',
        when: 'when the lab finishes',
        text: 'Your report is ready. Collect it at the front desk until 6 PM.'
      },
      {
        title: 'Health camp',
        channel: 'email',
        when: 'ten days before',
        text: 'Free dental check-up this Saturday: book your place'
      },
      {
        title: 'Closed for a holiday',
        channel: 'telegram',
        when: 'two days before',
        text: 'The clinic is closed on Thursday. We open again on Friday at 9 AM.'
      }
    ]
  },
  {
    id: 'schools',
    label: 'Schools',
    icon: 'tabler-school',
    sender: 'Your school',
    headline: 'Tell every parent the same day',
    summary: 'Fees, results, exam dates and sudden closures.',
    ideas: [
      {
        title: 'School closed',
        channel: 'sms',
        when: 'the evening before',
        text: 'School is closed tomorrow because of heavy rain. Classes start again on Wednesday.'
      },
      {
        title: 'Fee reminder',
        channel: 'whatsapp',
        when: 'a week before it’s due',
        text: 'The second-term fee is due on 15 Poush. Thank you.'
      },
      {
        title: 'Results are out',
        channel: 'email',
        when: 'on result day',
        text: 'Term results are out: how to collect the report card'
      },
      {
        title: 'Exam dates',
        channel: 'telegram',
        when: 'three weeks before',
        text: 'The exam timetable is out. The first paper is on Sunday at 11 AM.'
      }
    ]
  },
  {
    id: 'travel',
    label: 'Travel agencies',
    icon: 'tabler-bus',
    sender: 'Your travel agency',
    headline: 'Get everyone to the bus on time',
    summary: 'Bookings, departure times and the next season’s trips.',
    ideas: [
      {
        title: 'Departure reminder',
        channel: 'sms',
        when: 'the night before',
        text: 'Your bus to Pokhara leaves Kalanki at 7 AM. Please come 30 minutes early.'
      },
      {
        title: 'Seats booked',
        channel: 'whatsapp',
        when: 'right after they pay',
        text: 'Two seats to Chitwan are booked for Friday morning. Have a good trip!'
      },
      {
        title: 'Trekking season',
        channel: 'email',
        when: 'two months before',
        text: 'Autumn treks are open: choose your dates early'
      },
      {
        title: 'A question answered',
        channel: 'messenger',
        when: 'the same day',
        text: 'Yes, the Mustang tour includes the permit. Shall we hold two places?'
      }
    ]
  },
  {
    id: 'trading',
    label: 'Trading groups',
    icon: 'tabler-chart-candle',
    sender: 'Your trading group',
    headline: 'Reach members before the market opens',
    summary: 'Watchlists, class times and membership renewals.',
    ideas: [
      {
        title: 'Morning watchlist',
        channel: 'telegram',
        when: 'before 11 AM',
        text: 'The market opens at 11. Today’s watchlist is ready.'
      },
      {
        title: 'Class reminder',
        channel: 'sms',
        when: 'an hour before',
        text: 'Tonight’s class starts at 7 PM. The link is in your email.'
      },
      {
        title: 'Weekly summary',
        channel: 'email',
        when: 'on Friday evening',
        text: 'This week in the market: five charts worth a look'
      },
      {
        title: 'Renewal',
        channel: 'whatsapp',
        when: 'three days before it ends',
        text: 'Your membership ends in 3 days. Reply here to renew it.'
      }
    ]
  }
]
