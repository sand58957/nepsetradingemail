import api from './api'

import type { CampaignStatus } from '@/types/email'

/** "plain" is text with a button that the server lays out, "html" a page from the designer */
export type EmailKind = 'plain' | 'html'

/** What the drag-and-drop designer needs to open an email again */
export type EmailDesign = Record<string, unknown>

export interface EmailContent {
  subject: string
  preheader: string
  content_type: EmailKind
  body: string
  button_text: string
  button_url: string
}

/** An email campaign of a customer. Admins have the shared ones, see campaigns.ts. */
export interface OwnCampaign extends EmailContent {
  id: number
  name: string
  design?: EmailDesign
  sender_id: number | null

  /** Empty while no domain is connected */
  from_email: string
  to_everyone: boolean
  lists: { id: number; name: string; subscriber_count: number }[]
  status: CampaignStatus

  /** Why it stopped by itself */
  status_reason: string
  send_at: string | null
  started_at: string | null
  finished_at: string | null
  created_at: string
  updated_at: string
  to_send: number
  sent: number
  failed: number

  /** Unsubscribed between the start and their turn */
  skipped: number

  /** The connection broke while the email was on its way */
  unsure: number
  waiting: number
}

export type OwnCampaignPayload = Partial<EmailContent> & {
  name?: string
  design?: EmailDesign | null
  sender_id?: number
  to_everyone?: boolean
  lists?: number[]
}

export interface EmailPreviewData {
  subject: string
  html: string
  from_name: string
  from_email: string
}

export interface CampaignRecipient {
  id: number
  email: string
  name: string
  status: string
  reason: string
  updated_at: string
}

export interface Page<T> {
  results: T[]
  total: number
}

type PageParams = { page: number; per_page: number; status?: string }

const ownCampaignService = {
  getAll: async (params: PageParams & { search?: string }): Promise<Page<OwnCampaign>> => {
    const response = await api.get('/campaigns', { params })

    return response.data.data
  },

  getById: async (id: number): Promise<OwnCampaign> => {
    const response = await api.get(`/campaigns/${id}`)

    return response.data.data
  },

  create: async (data: OwnCampaignPayload): Promise<OwnCampaign> => {
    const response = await api.post('/campaigns', data)

    return response.data.data
  },

  update: async (id: number, data: OwnCampaignPayload): Promise<OwnCampaign> => {
    const response = await api.put(`/campaigns/${id}`, data)

    return response.data.data
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/campaigns/${id}`)
  },

  /** A draft with the same email, for the same people */
  copy: async (id: number): Promise<OwnCampaign> => {
    const original = await ownCampaignService.getById(id)

    return ownCampaignService.create({
      name: `${original.name.slice(0, 190)} (copy)`,
      subject: original.subject,
      preheader: original.preheader,
      content_type: original.content_type,
      body: original.body,
      design: original.design,
      button_text: original.button_text,
      button_url: original.button_url,
      sender_id: original.sender_id ?? 0,
      to_everyone: original.to_everyone,
      lists: original.lists.map(list => list.id)
    })
  },

  /** `sendAt` is when a "scheduled" campaign goes out */
  setStatus: async (id: number, status: CampaignStatus, sendAt?: Date): Promise<OwnCampaign> => {
    const response = await api.put(`/campaigns/${id}/status`, { status, send_at: sendAt?.toISOString() })

    return response.data.data
  },

  countAudience: async (everyone: boolean, lists: number[]): Promise<number> => {
    const response = await api.get('/campaigns/audience', { params: { everyone, lists: lists.join(',') } })

    return response.data.data.people
  },

  test: async (id: number, addresses: string[]): Promise<void> => {
    await api.post(`/campaigns/${id}/test`, { subscribers: addresses })
  },

  preview: async (id: number): Promise<EmailPreviewData> => {
    const response = await api.get(`/campaigns/${id}/preview`)

    return response.data.data
  },

  previewDraft: async (content: EmailContent, senderId: number | null): Promise<EmailPreviewData> => {
    const response = await api.post('/campaigns/preview', { ...content, sender_id: senderId ?? 0 })

    return response.data.data
  },

  getRecipients: async (id: number, params: PageParams): Promise<Page<CampaignRecipient>> => {
    const response = await api.get(`/campaigns/${id}/recipients`, { params })

    return response.data.data
  }
}

export default ownCampaignService
