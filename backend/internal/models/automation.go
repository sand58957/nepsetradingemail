package models

import (
	"encoding/json"
	"time"
)

type Automation struct {
	ID            int              `json:"id" db:"id"`
	Name          string           `json:"name" db:"name"`
	Description   string           `json:"description" db:"description"`
	TriggerType   string           `json:"trigger_type" db:"trigger_type"`
	TriggerConfig json.RawMessage  `json:"trigger_config" db:"trigger_config"`
	AccountID     *int             `json:"-" db:"account_id"`
	ListID        *int             `json:"list_id" db:"list_id"`
	SenderID      *int             `json:"sender_id" db:"sender_id"`
	LeaveWithList bool             `json:"leave_with_list" db:"leave_with_list"`
	IsActive      bool             `json:"is_active" db:"is_active"`
	ActivatedAt   *time.Time       `json:"activated_at" db:"activated_at"`
	EmailCount    int              `json:"email_count" db:"email_count"`
	InProgress    int              `json:"people_in_progress" db:"people_in_progress"`
	EmailsSent    int              `json:"emails_sent" db:"emails_sent"`
	CreatedAt     time.Time        `json:"created_at" db:"created_at"`
	UpdatedAt     time.Time        `json:"updated_at" db:"updated_at"`
	Steps         []AutomationStep `json:"steps,omitempty"`
}

type AutomationStep struct {
	ID           int             `json:"id" db:"id"`
	AutomationID int             `json:"automation_id" db:"automation_id"`
	StepOrder    int             `json:"step_order" db:"step_order"`
	StepType     string          `json:"step_type" db:"step_type"`
	Config       json.RawMessage `json:"config" db:"config"`
	DelayMinutes int             `json:"delay_minutes" db:"delay_minutes"`
	CreatedAt    time.Time       `json:"created_at" db:"created_at"`
}

type AutomationLog struct {
	ID           int             `json:"id" db:"id"`
	AutomationID int             `json:"automation_id" db:"automation_id"`
	StepID       *int64          `json:"step_id" db:"step_id"`
	SubscriberID *int64          `json:"subscriber_id" db:"subscriber_id"`
	Status       string          `json:"status" db:"status"`
	Details      json.RawMessage `json:"details" db:"details"`
	CreatedAt    time.Time       `json:"created_at" db:"created_at"`

	// The subscriber's, empty when they were deleted
	Email string `json:"email" db:"email"`
	Name  string `json:"name" db:"name"`
}

type CreateAutomationRequest struct {
	Name          string                    `json:"name"`
	Description   string                    `json:"description"`
	TriggerType   string                    `json:"trigger_type"`
	TriggerConfig json.RawMessage           `json:"trigger_config"`
	Steps         []CreateAutomationStepReq `json:"steps"`
}

type CreateAutomationStepReq struct {
	// ID is the step's own when it was saved before, so it stays the same step
	ID           int             `json:"id"`
	StepOrder    int             `json:"step_order"`
	StepType     string          `json:"step_type"`
	Config       json.RawMessage `json:"config"`
	DelayMinutes int             `json:"delay_minutes"`
}
