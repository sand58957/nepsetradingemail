export const formatCount = (value?: number | null) => (value ?? 0).toLocaleString('en-US')

export const formatPercent = (part?: number | null, whole?: number | null) =>
  whole ? `${(((part ?? 0) / whole) * 100).toFixed(1)}%` : '0%'

export const formatDay = (date: string) =>
  new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export const formatDateTime = (date: string) =>
  new Date(date).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  })
