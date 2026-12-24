export const SPECIALTIES = ["General", "Orthodontics"] as const

export type Specialty = (typeof SPECIALTIES)[number]

export function allSpecialties(): readonly Specialty[] {
  return SPECIALTIES
}

export function isSpecialty(value: unknown): value is Specialty {
  return typeof value === "string" && SPECIALTIES.includes(value as Specialty)
}
