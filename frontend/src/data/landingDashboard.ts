// A made-up shop's numbers for the dashboard shown on the homepage, in the shape the real
// one gets from /dashboard/activity. Counted back from today, so the picture never looks old,
// and always the same for the same day.

// Type Imports
import type { Activity, ActivityCampaign, ActivityRange, ChannelActivity } from '@/services/dashboard'

export const sampleShop = { name: 'Himal Clothing', initials: 'HC', plan: 'Advanced plan', person: 'SS' }

type SampleChannel = Exclude<ChannelActivity['id'], 'email'>

type Habit = {
  channel: SampleChannel
  name: string

  /** From Sunday */
  weekday: number
  hour: number

  /** How much of the list it goes to */
  share: number

  /** Only every second week */
  alternate?: boolean
}

// How many contacts there are today, and how many days ago there were about a third of them
const lists: Record<SampleChannel, { contacts: number; days: number }> = {
  sms: { contacts: 1930, days: 330 },
  whatsapp: { contacts: 1240, days: 210 },
  telegram: { contacts: 1120, days: 200 },
  messenger: { contacts: 610, days: 230 },
  'phone-sms': { contacts: 260, days: 240 }
}

const habits: Habit[] = [
  { channel: 'sms', name: 'Weekend deals', weekday: 5, hour: 10, share: 1 },
  { channel: 'sms', name: 'Order updates', weekday: 2, hour: 16, share: 0.32 },
  { channel: 'whatsapp', name: 'New arrivals', weekday: 3, hour: 17, share: 0.9 },
  { channel: 'whatsapp', name: 'Back in stock', weekday: 0, hour: 11, share: 0.45 },
  { channel: 'whatsapp', name: 'Weekend deals', weekday: 5, hour: 10, share: 0.6 },
  { channel: 'telegram', name: 'This week at the shop', weekday: 1, hour: 9, share: 0.95 },
  { channel: 'telegram', name: 'Members’ preview', weekday: 4, hour: 18, share: 0.7, alternate: true },
  { channel: 'messenger', name: 'Weekend opening hours', weekday: 5, hour: 17, share: 0.8 },
  { channel: 'messenger', name: 'Size guide', weekday: 2, hour: 13, share: 0.4, alternate: true },
  { channel: 'phone-sms', name: 'Ready to collect', weekday: 0, hour: 9, share: 0.6 }
]

const DAY = 24 * 60 * 60 * 1000

const order: SampleChannel[] = ['sms', 'whatsapp', 'telegram', 'messenger', 'phone-sms']

/** Between 0 and 1, and the same every time for the same day and use */
const chance = (day: number, use: number) => {
  const value = Math.sin(day * 12.9898 + use * 78.233) * 43758.5453

  return value - Math.floor(value)
}

const contactsOn = (channel: SampleChannel, daysAgo: number) =>
  Math.round(lists[channel].contacts * Math.exp(-daysAgo / lists[channel].days))

/** Today in Nepal, as a day number, and the hour there */
const nepalNow = () => {
  const now = Date.now() + (5 * 60 + 45) * 60 * 1000

  return { today: Math.floor(now / DAY), hour: Math.floor((now % DAY) / (DAY / 24)) }
}

const dateOf = (day: number) => new Date(day * DAY).toISOString().slice(0, 10)

/** The first day of each column, and the days it is compared with */
const periodOf = (range: ActivityRange, today: number) => {
  if (range === '12m') {
    const [year, month] = dateOf(today).split('-').map(Number)
    const monthStart = (back: number) => Date.UTC(year, month - 1 - back, 1) / DAY

    return {
      unit: 'month' as const,
      columns: Array.from({ length: 12 }, (_, index) => monthStart(11 - index)),
      from: monthStart(23),
      to: today - 365
    }
  }

  const [count, step] = { '7d': [7, 1], '30d': [30, 1], '12w': [12, 7] }[range]
  const first = today + 1 - count * step

  return {
    unit: step === 7 ? ('week' as const) : ('day' as const),
    columns: Array.from({ length: count }, (_, index) => first + index * step),
    from: first - count * step,
    to: first - 1
  }
}

const emptyWeek = () => Array.from({ length: 7 }, () => new Array<number>(24).fill(0))

export const sampleActivity = (range: ActivityRange): Activity => {
  const { today, hour: hourNow } = nepalNow()
  const { unit, columns, from, to } = periodOf(range, today)
  const zeros = () => new Array<number>(columns.length).fill(0)
  const sentHours = emptyWeek()
  const readHours = emptyWeek()
  const recent: ActivityCampaign[] = []

  const channels = order.map((id): ChannelActivity & { delivered_series: number[] } => {
    const hasRead = id === 'whatsapp'

    return {
      id,
      contacts: lists[id].contacts,
      campaigns: 0,
      ever_sent: true,
      sent: 0,
      delivered: 0,
      read: hasRead ? 0 : null,
      failed: 0,
      previous_sent: 0,
      previous_delivered: 0,
      previous_read: 0,
      series: zeros(),
      delivered_series: zeros(),
      read_series: hasRead ? zeros() : null,
      contact_series: columns.map((_, index) => {
        const last = index + 1 < columns.length ? columns[index + 1] - 1 : today

        return contactsOn(id, today - last)
      })
    }
  })

  for (let day = today; day >= from; day--) {
    const weekday = new Date(day * DAY).getUTCDay()
    const evenWeek = Math.floor((day - weekday) / 7) % 2 === 0

    habits.forEach((habit, index) => {
      if (habit.weekday !== weekday || (habit.alternate && !evenWeek)) return
      if (day === today && habit.hour > hourNow) return

      const channel = channels[order.indexOf(habit.channel)]
      const target = Math.round(contactsOn(habit.channel, today - day) * habit.share * (0.8 + chance(day, index) * 0.2))
      const failed = Math.round(target * (0.004 + chance(day, index + 20) * 0.016))
      const sent = target - failed
      const delivered = Math.round(sent * (0.976 + chance(day, index + 40) * 0.02))
      const read = habit.channel === 'whatsapp' ? Math.round(sent * (0.74 + chance(day, index + 60) * 0.1)) : 0

      if (recent.length < 6) {
        recent.push({
          channel: habit.channel,
          id: day * 10 + index,
          name: habit.name,
          status: 'sent',
          date: `${dateOf(day)}T${String(habit.hour).padStart(2, '0')}:00:00+05:45`,
          scheduled_at: null,
          target,
          sent,
          delivered,
          failed
        })
      }

      if (day >= columns[0]) {
        const at = columns.filter(first => day >= first).length - 1

        channel.campaigns += 1
        channel.sent += sent
        channel.failed += failed
        channel.series[at] += sent
        channel.delivered = (channel.delivered ?? 0) + delivered
        channel.delivered_series[at] += delivered
        sentHours[weekday][habit.hour] += sent

        if (channel.read_series) {
          channel.read = (channel.read ?? 0) + read
          channel.read_series[at] += read

          // Most people open a message in the hour it comes, the others later that day
          ;[0.55, 0.3, 0.15].forEach((part, later) => {
            readHours[weekday][habit.hour + later] += Math.round(read * part)
          })
        }
      } else if (day <= to) {
        channel.previous_sent += sent
        channel.previous_delivered += delivered
        channel.previous_read += read
      }
    })
  }

  const planned = (channel: SampleChannel, name: string, days: number, hour: number): ActivityCampaign => ({
    channel,
    id: days,
    name,
    status: 'scheduled',
    date: dateOf(today),
    scheduled_at: `${dateOf(today + days)}T${hour}:00:00+05:45`,
    target: lists[channel].contacts,
    sent: 0,
    delivered: 0,
    failed: 0
  })

  return {
    range,
    unit,
    columns: columns.map(dateOf),
    channels,
    sent_hours: sentHours,
    read_hours: readHours,
    recent,
    waiting: [
      planned('whatsapp', 'Winter jackets', 2, 17),
      planned('sms', 'Weekend sale', 4, 10),
      planned('telegram', 'New shop in Pokhara', 9, 11),
      { ...planned('messenger', 'Thank you for your order', 0, 10), id: 1, status: 'draft', scheduled_at: null }
    ]
  }
}
