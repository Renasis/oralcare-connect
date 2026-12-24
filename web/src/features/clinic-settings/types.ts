export interface ClinicSettings {
  name: string
  address: string
  phone: string
  email: string
  openDays: number[] // 0=Sun..6=Sat
  openTime: string // HH:mm
  closeTime: string
}

export const defaultClinicSettings: ClinicSettings = {
  name: "",
  address: "",
  phone: "",
  email: "",
  openDays: [1, 2, 3, 4, 5, 6],
  openTime: "08:00",
  closeTime: "17:00",
}

export type ClinicSettingsResult<T = void> = {
  success: true
  data: T
} | {
  success: false
  error: { code: string; message: string }
}
