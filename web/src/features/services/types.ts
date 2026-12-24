import { SPECIALTIES } from "@/shared/specialties"
import type { Specialty } from "@/shared/specialties"

export const SERVICE_DURATIONS = [30, 60, 90, 120] as const
export type ServiceDuration = (typeof SERVICE_DURATIONS)[number]

export interface ServiceRecord {
  id: string
  name: string
  durationMin: ServiceDuration
  price: number
  specialty: Specialty
  active: boolean
}

export interface ServiceInput {
  name: string
  durationMin: number
  price: number
  specialty: string
  active: boolean
}

export interface ServiceServiceError {
  code: string
  message: string
}

export type ServiceResult<T = void> = {
  success: true
  data: T
} | {
  success: false
  error: ServiceServiceError
}

export function validateServiceInput(input: ServiceInput): ServiceInput | { code: string; message: string } {
  if (!input.name.trim()) {
    return { code: "validation/name-required", message: "Service name is required." }
  }
  if (!SERVICE_DURATIONS.includes(input.durationMin as any)) {
    return {
      code: "validation/invalid-duration",
      message: "Duration must be 30, 60, 90 or 120 minutes.",
    }
  }
  if (!Number.isInteger(input.price) || input.price < 0) {
    return { code: "validation/invalid-price", message: "Price must be a whole number of centavos." }
  }
  const specialtyCheck: unknown = input.specialty
  if (!SPECIALTIES.includes(specialtyCheck as any)) {
    return { code: "validation/invalid-specialty", message: "Specialty must be General or Orthodontics." }
  }
  return input
}
