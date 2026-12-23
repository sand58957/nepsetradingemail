import api from './api'

import type { EmailPreviewData } from './ownCampaigns'

export type DelayUnit = 'minutes' | 'hours' | 'days'

/** An email, or how a wait was typed in */
export interface AutomationStepConfig {
  subject?: string
  body?: string
  button_text?: string
  button_url?: string
  delay_value?: number
  delay_unit?: DelayUnit
}

export interface AutomationStepData {
  id: number
  step_order: number
  step_type: 'send_email' | 'wait'
  config: AutomationStepConfig
  delay_minutes: number
}

export interface AutomationTriggerConfig {
  list_id: number | null
  sender_id: number | null
  exit_criteria: 'all_emails_sent' | 'no_longer_meets_entry'
}

export interface AutomationData {
  id: number
  name: string
  description: string
  trigger_type: string
  trigger_config: Partial<AutomationTriggerConfig>
  list_id: number | null
  is_active: boolean
  email_count: number
  people_in_progress: number
  emails_sent: number
  steps?: AutomationStepData[]
  created_at: string
}

export interface AutomationSender {
  id: number
  domain: string
  from_email: string
  from_name: string
}

export interface AutomationOptions {
  lists: { id: number; name: string; subscriber_count: number }[]
  senders: AutomationSender[]

  /** -1 when the plan has no limit */
  monthly_limit: number
  monthly_used: number
  renews_at: string

  /** An admin's list pages show the shared lists, which automations don't watch */
  uses_shared_lists: boolean
}

export interface AutomationLogData {
  id: number
  status: string
  details: { subject?: string; reason?: string }
  email: string
  name: string
  created_at: string
}

export interface AutomationPayload {
  name: string
  description: string
  trigger_type: 'subscriber_added'
  trigger_config: AutomationTriggerConfig

  /** Steps that were saved before carry their id, so nobody gets an email twice after a change */
  steps: {
    id?: number
    step_type: 'send_email' | 'wait'
    config: AutomationStepConfig
    delay_minutes: number
  }[]
}

const automationService = {
  getAll: async (): Promise<AutomationData[]> => {
    const response = await api.get('/automations', { params: { per_page: 500 } })

    return response.data.data
  },

  getById: async (id: number): Promise<AutomationData> => {
    const response = await api.get(`/automations/${id}`)

    return response.data.data
  },

  getOptions: async (): Promise<AutomationOptions> => {
    const response = await api.get('/automations/options')

    return response.data.data
  },

  create: async (data: AutomationPayload): Promise<AutomationData> => {
    const response = await api.post('/automations', data)

    return response.data.data
  },

  update: async (id: number, data: AutomationPayload): Promise<AutomationData> => {
    const response = await api.put(`/automations/${id}`, data)

    return response.data.data
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/automations/${id}`)
  },

  toggleStatus: async (id: number): Promise<AutomationData> => {
    const response = await api.put(`/automations/${id}/toggle`)

    return response.data.data
  },

  preview: async (config: AutomationStepConfig, senderId: number | null): Promise<EmailPreviewData> => {
    const response = await api.post('/automations/preview', { ...config, sender_id: senderId ?? 0 })

    return response.data.data
  },

  getLogs: async (
    id: number,
    params: { page: number; per_page: number }
  ): Promise<{ data: AutomationLogData[]; total: number }> => {
    const response = await api.get(`/automations/${id}/logs`, { params })

    return response.data
  }
}

export default automationService
