export type ScheduleRequestStatus = "pending" | "approved" | "declined"

export interface ScheduleRequest {
  id: string
  dentistUid: string
  date: string // YYYY-MM-DD
  start: string // HH:mm
  end: string
  reason: string
  status: ScheduleRequestStatus
  reviewedBy: string
  reviewNote: string
}

export interface ScheduleRequestInput {
  dentistUid: string
  date: string
  start: string
  end: string
  reason: string
}
