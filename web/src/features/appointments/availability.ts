import type { ClinicSettings } from "@/features/clinic-settings/types"
import type { Block, DentistSchedule } from "@/features/schedules/types"
import type { DentistOption } from "@/features/schedules/types"
import type { ServiceRecord } from "@/features/services/types"

export type SlotReason = "closed" | "off-duty" | "blocked" | "taken" | "past"

export interface Slot {
  time: string
  available: boolean
  reason: SlotReason | null
}

export interface NowInput {
  date: string // YYYY-MM-DD
  time: string // HH:mm
}

export interface AvailabilityInput {
  clinic: ClinicSettings
  schedule: DentistSchedule | null
  blocks: Block[]
  takenSlotTimes: string[] // 30-minute segment start times, "HH:mm"
  now: NowInput
}

const SLOT_STEP_MINUTES = 30

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number)
  return hours * 60 + minutes
}

function toTime(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  return `${String(hours).padStart(2, "0")}:${String(remainingMinutes).padStart(2, "0")}`
}

function dayOfWeek(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay()
}

function isInPast(date: string, startMinutes: number, now: NowInput): boolean {
  if (date < now.date) return true
  if (date > now.date) return false
  return startMinutes < toMinutes(now.time)
}

/**
 * Returns 30-minute step candidate slots for a date and dentist, scoped to clinic hours,
 * each labelled with an availability reason when unavailable.
 *
 * Pure function: no Firestore calls, no side effects, no mutation of inputs.
 * The `now` value is interpreted as Asia/Manila local date/time.
 */
export function getSlots(
  date: string,
  dentistUid: string,
  durationMin: number,
  input: AvailabilityInput
): Slot[] {
  const { clinic, schedule, blocks, takenSlotTimes, now } = input

  const openMinutes = toMinutes(clinic.openTime)
  const closeMinutes = toMinutes(clinic.closeTime)
  const dow = dayOfWeek(date)
  const clinicClosed = !clinic.openDays.includes(dow)

  const dayHours = schedule?.days[String(dow)]
  const dentistStartMinutes = dayHours ? toMinutes(dayHours.start) : null
  const dentistEndMinutes = dayHours ? toMinutes(dayHours.end) : null

  const relevantBlocks = blocks
    .filter(
      (block) =>
        block.date === date && (block.dentistUid === "" || block.dentistUid === dentistUid)
    )
    .map((block) => ({ start: toMinutes(block.start), end: toMinutes(block.end) }))

  const takenSegmentStarts = new Set(takenSlotTimes)

  const slots: Slot[] = []

  if (durationMin <= 0 || closeMinutes <= openMinutes) {
    return slots
  }

  const segmentCount = Math.ceil(durationMin / SLOT_STEP_MINUTES)

  for (let startMinutes = openMinutes; startMinutes < closeMinutes; startMinutes += SLOT_STEP_MINUTES) {
    const time = toTime(startMinutes)

    if (clinicClosed) {
      slots.push({ time, available: false, reason: "closed" })
      continue
    }

    if (isInPast(date, startMinutes, now)) {
      slots.push({ time, available: false, reason: "past" })
      continue
    }

    if (
      dentistStartMinutes === null ||
      dentistEndMinutes === null ||
      startMinutes < dentistStartMinutes ||
      startMinutes >= dentistEndMinutes
    ) {
      slots.push({ time, available: false, reason: "off-duty" })
      continue
    }

    const endMinutes = startMinutes + durationMin
    if (endMinutes > closeMinutes) {
      slots.push({ time, available: false, reason: "closed" })
      continue
    }

    if (endMinutes > dentistEndMinutes) {
      slots.push({ time, available: false, reason: "off-duty" })
      continue
    }

    let reason: SlotReason | null = null
    for (let i = 0; i < segmentCount; i++) {
      const segmentStart = startMinutes + i * SLOT_STEP_MINUTES
      const segmentEnd = segmentStart + SLOT_STEP_MINUTES

      const blocked = relevantBlocks.some(
        (block) => segmentStart < block.end && segmentEnd > block.start
      )
      if (blocked) {
        reason = "blocked"
        break
      }

      const taken = takenSegmentStarts.has(toTime(segmentStart))
      if (taken) {
        reason = "taken"
        break
      }
    }

    slots.push({ time, available: reason === null, reason })
  }

  return slots
}

/**
 * Orders dentists so that those whose specialties contain the selected
 * service's specialty come first, followed by all others.
 * Order is preserved within each group; input is not mutated.
 */
export function recommendDentists(
  service: Pick<ServiceRecord, "specialty">,
  dentists: DentistOption[]
): DentistOption[] {
  const matching: DentistOption[] = []
  const others: DentistOption[] = []
  for (const dentist of dentists) {
    if (dentist.specialties.includes(service.specialty)) {
      matching.push(dentist)
    } else {
      others.push(dentist)
    }
  }
  return [...matching, ...others]
}
