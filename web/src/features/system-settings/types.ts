export interface SystemSettings {
  systemName: string
  shortName: string
  tagline: string
  logoData: string
  primaryColor: string
  accentColor: string
}

export interface SettingsDocument extends SystemSettings {
  createdAt: Date
  updatedAt: Date
}

export const defaultSettings: SystemSettings = {
  systemName: "Dental Clinic",
  shortName: "Dental",
  tagline: "",
  logoData:
    'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="10" fill="%230F766E"/><path d="M22 12h4v8h8v4h-8v8h-4v-8h-8v-4h8v-8z" fill="%23FFFFFF"/></svg>',
  primaryColor: "#0F766E",
  accentColor: "#0EA5E9",
}

export interface SettingsServiceError {
  code: string
  message: string
}

export type SettingsResult<T = void> = {
  success: true
  data: T
} | {
  success: false
  error: SettingsServiceError
}
