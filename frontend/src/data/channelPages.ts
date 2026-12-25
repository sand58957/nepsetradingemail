// Imports
import type { ChannelId } from './landingChannels'

// One landing page per channel. Every statement here is already made on the homepage,
// in its questions or on the About page, or can be seen in the dashboard. Before adding
// a claim (a network, a delivery rate, a customer), check it the same way.

export type ChannelPage = {
  id: ChannelId
  /** The page's address, without the leading slash */
  slug: string
  /** What the footer and other pages call it */
  label: string
  title: string
  description: string
  heading: string
  lede: string
  steps: { title: string; text: string }[]
  features: { icon: string; title: string; text: string }[]
  /** What a careful buyer should know before choosing this channel */
  know: string[]
  faqs: { question: string; answer: string }[]
}

export const channelPages: ChannelPage[] = [
  {
    id: 'sms',
    slug: 'bulk-sms',
    label: 'Bulk SMS',
    title: 'Bulk SMS in Nepal | Nepal Fillings',
    description:
      'Send bulk SMS campaigns to customers in Nepal through your own Aakash SMS account. Schedule messages, manage contacts and see the status of every SMS.',
    heading: 'Bulk SMS for businesses in Nepal',
    lede: 'Schedule SMS campaigns to your customers and see what happened to every message. Nepal Fillings sends through your own Aakash SMS account, so the credits and the sender ID stay yours.',
    steps: [
      {
        title: 'Open an Aakash SMS account',
        text: 'Buy SMS credits from Aakash SMS. You pay them directly for the messages you send.'
      },
      {
        title: 'Connect it',
        text: 'Paste your Aakash SMS auth token and sender ID into the SMS settings in your dashboard.'
      },
      {
        title: 'Add your contacts',
        text: 'Import phone numbers, sort them into groups, and keep track of who has opted in.'
      },
      {
        title: 'Send or schedule',
        text: 'Write the message, choose who gets it, and send now or pick a day and time.'
      }
    ],
    features: [
      {
        icon: 'tabler-clock',
        title: 'Scheduled campaigns',
        text: 'Write the Friday offer on Monday and choose when it goes out.'
      },
      {
        icon: 'tabler-list-check',
        title: 'A status for every message',
        text: 'See which messages were delivered, sent, queued or failed, number by number.'
      },
      {
        icon: 'tabler-users-group',
        title: 'Contacts and groups',
        text: 'Import your list, group it, and send to the whole list or only one group.'
      },
      {
        icon: 'tabler-chart-bar',
        title: 'Campaign reports',
        text: 'Messages sent, delivered and failed for each campaign and over time.'
      },
      {
        icon: 'tabler-code',
        title: 'SMS from your own website',
        text: 'Send SMS from your website, app or CRM through the REST API, with prepaid API credits.'
      }
    ],
    know: [
      'SMS is part of the Advanced plan.',
      'The plan covers the dashboard. The SMS messages themselves are paid for in your Aakash SMS account.',
      'You need your own Aakash SMS auth token and sender ID before you can send.'
    ],
    faqs: [
      {
        question: 'Can I send bulk SMS to customers across Nepal?',
        answer:
          'Yes. Nepal Fillings sends SMS campaigns through your own Aakash SMS account: you open an account with Aakash SMS, buy SMS credits there, and connect your auth token and sender ID in Nepal Fillings. You can then schedule campaigns and see the status of each message.'
      },
      {
        question: 'What does bulk SMS cost?',
        answer:
          'There are two parts. The Nepal Fillings Advanced plan, priced in NPR by the size of your list, covers the dashboard. The SMS messages are paid for separately, as credits in your own Aakash SMS account.'
      },
      {
        question: 'Can my website or app send SMS automatically?',
        answer:
          'Yes, through the REST API. Create an API key for SMS in your dashboard and send from your website, app or CRM. Test keys work straight away; live sends use prepaid API credits, which our team adds to your account.'
      }
    ]
  },
  {
    id: 'whatsapp',
    slug: 'whatsapp-marketing',
    label: 'WhatsApp marketing',
    title: 'WhatsApp Marketing in Nepal | Nepal Fillings',
    description:
      'Send WhatsApp campaigns to customers in Nepal from your own number, linked by QR code. Manage contacts, groups and templates, and see what was delivered and read.',
    heading: 'WhatsApp marketing from your own number',
    lede: 'Link a WhatsApp number by scanning a QR code and send campaigns from it to the customers who asked to hear from you.',
    steps: [
      {
        title: 'Link your number',
        text: 'Scan a QR code in your dashboard with the WhatsApp number you want to send from.'
      },
      {
        title: 'Add your contacts',
        text: 'Import the customers who agreed to get WhatsApp messages from you, and sort them into groups.'
      },
      {
        title: 'Write the message',
        text: 'Start from a template in the library or write your own.'
      },
      {
        title: 'Send and follow up',
        text: 'Send the campaign and see how many messages were delivered and read.'
      }
    ],
    features: [
      {
        icon: 'tabler-qrcode',
        title: 'Your own number',
        text: 'Customers see the number they already know, linked in a minute by QR code.'
      },
      {
        icon: 'tabler-template',
        title: 'Message templates',
        text: 'Keep the messages you send often, and start from the template library.'
      },
      {
        icon: 'tabler-users-group',
        title: 'Contacts and groups',
        text: 'Send to everyone who opted in, or only to one group.'
      },
      {
        icon: 'tabler-checks',
        title: 'Delivered and read',
        text: 'Each campaign shows how many messages arrived and how many were opened.'
      },
      {
        icon: 'tabler-code',
        title: 'WhatsApp from your own website',
        text: 'Send WhatsApp messages from your website, app or CRM through the REST API.'
      }
    ],
    know: [
      'This is not Meta’s official WhatsApp Business API. There is no template approval and no verified badge.',
      'WhatsApp can restrict a linked number, especially if people who did not agree to hear from you report your messages.',
      'Link a number you can afford to lose, message only people who opted in, and use SMS or email for anything critical.',
      'WhatsApp is part of the Growing Business plan and above.'
    ],
    faqs: [
      {
        question: 'Is this the official WhatsApp Business API?',
        answer:
          "No. You link a WhatsApp number by scanning a QR code, and messages are sent from that number through a WhatsApp Web connection that Nepal Fillings runs. It is not Meta's WhatsApp Business API, so there is no template approval or verified badge."
      },
      {
        question: 'Can WhatsApp block my number?',
        answer:
          'It can. WhatsApp can restrict a linked number, especially if people who did not agree to hear from you report your messages. Link a number you can afford to lose, message only people who opted in, and use SMS or email for anything critical.'
      },
      {
        question: 'Which plan includes WhatsApp?',
        answer:
          'WhatsApp campaigns start on the Growing Business plan, which is priced in NPR by the size of your list and billed monthly or yearly.'
      }
    ]
  },
  {
    id: 'email',
    slug: 'email-marketing',
    label: 'Email marketing',
    title: 'Email Marketing in Nepal | Nepal Fillings',
    description:
      'Email marketing for businesses in Nepal: drag-and-drop templates, automations and reports on opens and clicks. Free for up to 500 subscribers, priced in NPR.',
    heading: 'Email marketing, free for your first 500 subscribers',
    lede: 'Design a campaign with drag-and-drop templates, send it to your list, and see who opened and clicked. The free plan sends 12,000 emails a month with no card required.',
    steps: [
      {
        title: 'Create a free account',
        text: 'Sign up without a card. The free plan holds up to 500 subscribers.'
      },
      {
        title: 'Add your subscribers',
        text: 'Import the people who signed up to hear from you and sort them into lists.'
      },
      {
        title: 'Design the email',
        text: 'Pick a ready template and change it by dragging blocks, with no code to write.'
      },
      {
        title: 'Send and read the report',
        text: 'Send now or schedule it, then see deliveries, opens and clicks.'
      }
    ],
    features: [
      {
        icon: 'tabler-layout-grid',
        title: 'Drag-and-drop templates',
        text: 'Ready email templates you can change block by block.'
      },
      {
        icon: 'tabler-automation',
        title: 'Automations',
        text: 'Build an email series once, such as a welcome and a first-order offer, and every new subscriber gets it.'
      },
      {
        icon: 'tabler-chart-bar',
        title: 'Opens, clicks and deliveries',
        text: 'See what reached people and what they did with it, for every campaign.'
      },
      {
        icon: 'tabler-users-group',
        title: 'Subscriber lists',
        text: 'Keep separate lists for separate audiences and send to the right one.'
      },
      {
        icon: 'tabler-code',
        title: 'Email from your own website',
        text: 'Send email from your website, app or CRM through the REST API.'
      }
    ],
    know: [
      'Email is included in every plan, starting with Free.',
      'The free plan is for up to 500 subscribers and 12,000 emails a month.',
      'Above 500 subscribers, paid plans are priced in NPR by the size of your list.'
    ],
    faqs: [
      {
        question: 'Is there a free plan for email marketing?',
        answer:
          'Yes. You can start free with up to 500 subscribers and 12,000 emails a month, with no card required. You move to a paid plan only when your list grows beyond that.'
      },
      {
        question: 'Do I need to know how to code an email?',
        answer:
          'No. Campaigns are designed with drag-and-drop templates, so you change text, pictures and buttons directly.'
      },
      {
        question: 'Can I send emails automatically?',
        answer:
          'Yes. An automation is an email series you build once. Each new subscriber then gets it at the right time, for example a welcome straight away and an offer a day later.'
      }
    ]
  },
  {
    id: 'telegram',
    slug: 'telegram-marketing',
    label: 'Telegram marketing',
    title: 'Telegram Marketing in Nepal | Nepal Fillings',
    description:
      'Telegram marketing for businesses in Nepal. People subscribe through your own bot, and you send broadcasts to everyone or to chosen groups. Free to start.',
    heading: 'Telegram marketing through your own bot',
    lede: 'People subscribe by opening your Telegram bot. You then send alerts and offers to all of them, or only to the groups you choose, from the same dashboard as your other channels.',
    steps: [
      {
        title: 'Create a Telegram bot',
        text: 'Make a bot for your business in Telegram. It belongs to you.'
      },
      {
        title: 'Connect it',
        text: 'Add the bot to your Nepal Fillings account.'
      },
      {
        title: 'Share the link',
        text: 'Put the bot’s subscription link on your page, your posts or a poster in the shop.'
      },
      {
        title: 'Send a broadcast',
        text: 'Everyone who subscribed is in your contacts. Message all of them or one group.'
      }
    ],
    features: [
      {
        icon: 'tabler-robot',
        title: 'Your own bot',
        text: 'Subscribers talk to a bot with your name, not ours.'
      },
      {
        icon: 'tabler-user-plus',
        title: 'Subscribers join themselves',
        text: 'Anyone who opens your link and starts the bot is added to your contacts.'
      },
      {
        icon: 'tabler-speakerphone',
        title: 'Broadcasts',
        text: 'Send one message to every subscriber at once.'
      },
      {
        icon: 'tabler-users-group',
        title: 'Groups',
        text: 'Send only to the groups a message is meant for.'
      }
    ],
    know: [
      'Telegram is included in every plan, starting with Free.',
      'You can only message people who subscribed through your bot.',
      'Telegram is not available through the REST API.'
    ],
    faqs: [
      {
        question: 'How does Telegram marketing work on Nepal Fillings?',
        answer:
          'You create a Telegram bot, connect it to your Nepal Fillings account, and share its subscription link with your audience. People who subscribe through your bot are added to your contacts, and you can then send broadcasts to all subscribers or to specific groups from the dashboard.'
      },
      {
        question: 'Is Telegram marketing free?',
        answer: 'Telegram campaigns through your bot are included in the free plan, for up to 500 subscribers.'
      },
      {
        question: 'Can I message people who have not subscribed?',
        answer: 'No. Broadcasts go to people who subscribed through your bot, which is how Telegram bots work.'
      }
    ]
  },
  {
    id: 'messenger',
    slug: 'messenger-marketing',
    label: 'Messenger marketing',
    title: 'Facebook Messenger Marketing in Nepal | Nepal Fillings',
    description:
      'Message the people who are in touch with your business on Facebook. Connect your Facebook Page and send Messenger campaigns from one dashboard, priced in NPR.',
    heading: 'Messenger marketing for your Facebook Page',
    lede: 'Many customers in Nepal ask about a product by messaging a Facebook Page. Connect yours and write back to those people from the same dashboard as your SMS, email and WhatsApp.',
    steps: [
      {
        title: 'Connect your Facebook Page',
        text: 'Link the Page your customers already message.'
      },
      {
        title: 'See who is in touch',
        text: 'People who have messaged your Page appear as contacts.'
      },
      {
        title: 'Write the message',
        text: 'A reply to a question, a restock notice, or an offer.'
      },
      {
        title: 'Send it',
        text: 'Send the campaign and follow it in the report.'
      }
    ],
    features: [
      {
        icon: 'tabler-brand-facebook',
        title: 'Your own Page',
        text: 'Messages come from the Facebook Page your customers know.'
      },
      {
        icon: 'tabler-message-circle',
        title: 'People already in touch',
        text: 'Reach the people who started a conversation with your business.'
      },
      {
        icon: 'tabler-layout-dashboard',
        title: 'One dashboard',
        text: 'Messenger sits beside email, SMS, WhatsApp and Telegram under one login.'
      },
      {
        icon: 'tabler-code',
        title: 'Messenger from your own website',
        text: 'Send Messenger messages from your website, app or CRM through the REST API.'
      }
    ],
    know: [
      'Messenger is part of the Advanced plan.',
      'You can message people who have messaged your Facebook Page, not everyone who follows it.',
      'You need a Facebook Page for your business.'
    ],
    faqs: [
      {
        question: 'Who can I message on Messenger?',
        answer:
          'People who have messaged your Facebook Page. Messenger marketing is for continuing conversations customers started, not for writing to strangers.'
      },
      {
        question: 'Which plan includes Messenger?',
        answer:
          'Messenger is part of the Advanced plan, which includes all five channels and is priced in NPR by the size of your list.'
      },
      {
        question: 'Do I need a Facebook Page?',
        answer: 'Yes. Messenger campaigns are sent through your own Facebook Page, which you connect in the dashboard.'
      }
    ]
  }
]

export const channelPageBySlug = Object.fromEntries(channelPages.map(page => [page.slug, page])) as Record<
  string,
  ChannelPage
>

export const channelPageById = Object.fromEntries(channelPages.map(page => [page.id, page])) as Record<
  ChannelId,
  ChannelPage
>
