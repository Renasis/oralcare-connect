import { doc, getDoc, getDocs, setDoc, deleteDoc, collection } from "firebase/firestore"
import { db } from "@/shared/firebase"
import type { DentistSchedule, Block, DayHours, DentistOption } from "./types"
import { isValidTime, isValidDate, startBeforeEnd, isHalfHourStep } from "./types"
import { getClinicSettings } from "@/features/clinic-settings/api"

function makeError(code: string, message: string): { code: string; message: string } {
  return { code, message }
}

function validateBlockInput(
  date: string,
  start: string,
  end: string,
  reason: string
): { ok: boolean; error?: { code: string; message: string } } {
  if (!isValidDate(date)) {
    return { ok: false, error: { code: "validation/invalid-date", message: "Invalid date format." } }
  }
  if (!isValidTime(start) || !isValidTime(end)) {
    return { ok: false, error: { code: "validation/invalid-time", message: "Invalid time format. Use HH:mm with 00 or 30 minutes." } }
  }
  if (!startBeforeEnd(start, end)) {
    return { ok: false, error: { code: "validation/start-before-end", message: "End time must be after start time." } }
  }
  if (!isHalfHourStep(start) || !isHalfHourStep(end)) {
    return { ok: false, error: { code: "validation/half-hour-step", message: "Times must be on 30-minute steps." } }
  }
  if (!reason?.trim()) {
    return { ok: false, error: { code: "validation/reason-required", message: "Reason is required." } }
  }
  return { ok: true }
}

export async function listDentists(): Promise<DentistOption[]> {
  try {
    const snap = await getDocs(collection(db, "dentists"))
    return snap.docs.map((docRef) => {
      const data = docRef.data() as Record<string, unknown>
      return {
        uid: docRef.id,
        displayName: typeof data.displayName === "string" && data.displayName.trim() ? data.displayName : docRef.id,
        specialties: Array.isArray(data.specialties)
          ? data.specialties.filter((s): s is string => typeof s === "string")
          : [],
      }
    })
  } catch (err) {
    throw makeError(err instanceof Error ? err.name : "unknown", err instanceof Error ? err.message : "Failed to list dentists.")
  }
}

export async function listDentistSchedules(): Promise<{ [uid: string]: DentistSchedule }> {
  try {
    const snap = await getDocs(collection(db, "dentistSchedules"))
    const result: { [uid: string]: DentistSchedule } = {}
    for (const docRef of snap.docs) {
      const data = docRef.data() as Record<string, unknown>
      result[data.dentistUid as string] = {
        dentistUid: data.dentistUid as string,
        days: (typeof data.days === "object" && data.days !== null ? data.days : {}) as Record<string, DayHours>,
      }
    }
    return result
  } catch (err) {
    throw makeError(err instanceof Error ? err.name : "unknown", err instanceof Error ? err.message : "Failed to list dentist schedules.")
  }
}

export async function getDentistSchedule(uid: string): Promise<DentistSchedule | null> {
  try {
    const snap = await getDoc(doc(db, "dentistSchedules", uid))
    if (!snap.exists()) return null
    const data = snap.data() as Record<string, unknown>
    return {
      dentistUid: data.dentistUid as string,
      days: (typeof data.days === "object" && data.days !== null ? data.days : {}) as Record<string, DayHours>,
    }
  } catch (err) {
    throw makeError(err instanceof Error ? err.name : "unknown", err instanceof Error ? err.message : "Failed to get dentist schedule.")
  }
}

export async function saveDentistSchedule(uid: string, days: Record<string, { start: string; end: string }>): Promise<void> {
  try {
    await setDoc(doc(db, "dentistSchedules", uid), {
      dentistUid: uid,
      days,
      updatedAt: new Date(),
    })
  } catch (err) {
    throw makeError(err instanceof Error ? err.name : "unknown", err instanceof Error ? err.message : "Failed to save dentist schedule.")
  }
}

export async function listBlocks(): Promise<Block[]> {
  try {
    const snap = await getDocs(collection(db, "blocks"))
    return snap.docs.map((docRef) => {
      const data = docRef.data() as Record<string, unknown>
      return {
        id: docRef.id,
        date: typeof data.date === "string" ? data.date : "",
        start: typeof data.start === "string" ? data.start : "",
        end: typeof data.end === "string" ? data.end : "",
        dentistUid: typeof data.dentistUid === "string" ? data.dentistUid : "",
        reason: typeof data.reason === "string" ? data.reason : "",
      } as Block
    })
  } catch (err) {
    throw makeError(err instanceof Error ? err.name : "unknown", err instanceof Error ? err.message : "Failed to list blocks.")
  }
}

export async function createBlock(
  date: string,
  start: string,
  end: string,
  dentistUid: string,
  reason: string
): Promise<{ success: boolean; error?: { code: string; message: string } }> {
  const validation = validateBlockInput(date, start, end, reason)
  if (!validation.ok) {
    return { success: false, error: validation.error }
  }

  try {
    await setDoc(doc(db, "blocks", crypto.randomUUID()), {
      date,
      start,
      end,
      dentistUid,
      reason: reason.trim(),
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: { code: err instanceof Error ? err.name : "unknown", message: err instanceof Error ? err.message : "Failed to create block." },
    }
  }
}

export async function deleteBlock(id: string): Promise<{ success: boolean; error?: { code: string; message: string } }> {
  try {
    await deleteDoc(doc(db, "blocks", id))
    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: { code: err instanceof Error ? err.name : "unknown", message: err instanceof Error ? err.message : "Failed to delete block." },
    }
  }
}

export async function validateBlockAgainstClinicHours(
  date: string,
  start: string,
  end: string
): Promise<{ ok: boolean; message?: string }> {
  try {
    const settings = await getClinicSettings()
    if (!settings.success) return { ok: false, message: "Could not load clinic settings." }

    if (!isValidDate(date)) return { ok: false, message: "Invalid date format." }
    if (!isValidTime(start) || !isValidTime(end)) return { ok: false, message: "Invalid time format." }
    if (!startBeforeEnd(start, end)) return { ok: false, message: "End time must be after start time." }
    if (!isHalfHourStep(start) || !isHalfHourStep(end)) return { ok: false, message: "Times must be on 30-minute steps." }

    // Block must be on an open day
    const dateObj = new Date(`${date}T00:00:00Z`)
    const dayKey = dateObj.getUTCDay() // 0=Sun..6=Sat
    if (!settings.data.openDays.includes(dayKey)) {
      return { ok: false, message: "Clinic is closed on that day." }
    }

    // Block must be inside clinic open hours
    const [sh, sm] = start.split(":").map(Number)
    const [eh, em] = end.split(":").map(Number)
    const startMinutes = sh * 60 + sm
    const endMinutes = eh * 60 + em
    const openMinutes = settings.data.openTime.split(":").reduce((acc, part) => acc * 60 + Number(part), 0)
    const closeMinutes = settings.data.closeTime.split(":").reduce((acc, part) => acc * 60 + Number(part), 0)

    if (startMinutes < openMinutes || endMinutes > closeMinutes) {
      return { ok: false, message: `Block must be between ${settings.data.openTime} and ${settings.data.closeTime}.` }
    }

    return { ok: true }
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Validation error." }
  }
}
