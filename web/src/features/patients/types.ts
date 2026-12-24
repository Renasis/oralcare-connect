export type PatientStatus = "pending" | "active" | "rejected"

export interface PatientRecord {
  id: string
  uid: string
  fullName: string
  birthDate: string
  sex: string
  contactNo: string
  email: string
  address: string
  reviewedBy?: string
  reviewNote?: string
  status: PatientStatus
}

export interface NewPatientInput {
  fullName: string
  birthDate: string
  sex: string
  contactNo: string
  email?: string
  address?: string
}

export interface PendingPatient {
  uid: string
  fullName: string
  birthDate: string
  sex: string
  contactNo: string
  email: string
}
