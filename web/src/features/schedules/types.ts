export interface DayHours { start: string; end: string }
export interface DentistSchedule { dentistUid: string; days: Record<string, DayHours> }
export interface DentistOption { uid: string; displayName: string; specialties: string[] }
export interface Block {
  id: string
  date: string // YYYY-MM-DD
  start: string // HH:mm
  end: string
  dentistUid: string // "" means whole clinic
  reason: string
}

export const DAY_KEYS = ["0", "1", "2", "3", "4", "5", "6"] as const // 0=Sun..6=Sat
export type DayKey = (typeof DAY_KEYS)[number]

export function isValidTime(value: string): boolean {
  const m = value.match(/^(\d{2}):(\d{2})$/)
  if (!m) return false
  const hh = parseInt(m[1], 10)
  const mm = parseInt(m[2], 10)
  if (hh < 0 || hh > 23) return false
  if (mm !== 0 && mm !== 30) return false
  return true
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split("-").map(Number)
  if (m < 1 || m > 12 || d < 1 || d > 31) return false
  const date = new Date(Date.UTC(y, m - 1, d))
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  )
}

export function isHalfHourStep(value: string): boolean {
  return /^\d{2}:30$/.test(value) || /^\d{2}:00$/.test(value)
}

export function startBeforeEnd(start: string, end: string): boolean {
  if (!isValidTime(start) || !isValidTime(end)) return false
  const [sh, sm] = start.split(":").map(Number)
  const [eh, em] = end.split(":").map(Number)
  const st = sh * 60 + sm
  const et = eh * 60 + em
  return et > st
}

export function isSameDay(dateA: string, dateB: string): boolean {
  if (!isValidDate(dateA) || !isValidDate(dateB)) return false
  return dateA === dateB
}
