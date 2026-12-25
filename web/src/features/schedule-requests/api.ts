import { doc, getDoc, getDocs, collection, query, where, doc as docFn, setDoc, updateDoc, writeBatch } from "firebase/firestore"
import { db } from "@/shared/firebase"
import type { ScheduleRequest, ScheduleRequestInput } from "./types"
import { isValidTime, isValidDate, startBeforeEnd, isHalfHourStep } from "@/features/schedules/types"

function makeError(code: string, message: string): { code: string; message: string } {
  return { code, message }
}

function validateRequestInput(input: ScheduleRequestInput): { ok: boolean; error?: { code: string; message: string } } {
  if (!isValidDate(input.date)) {
    return { ok: false, error: { code: "validation/invalid-date", message: "Invalid date format." } }
  }
  if (!isValidTime(input.start) || !isValidTime(input.end)) {
    return { ok: false, error: { code: "validation/invalid-time", message: "Invalid time format. Use HH:mm with 00 or 30 minutes." } }
  }
  if (!startBeforeEnd(input.start, input.end)) {
    return { ok: false, error: { code: "validation/start-before-end", message: "End time must be after start time." } }
  }
  if (!isHalfHourStep(input.start) || !isHalfHourStep(input.end)) {
    return { ok: false, error: { code: "validation/half-hour-step", message: "Times must be on 30-minute steps." } }
  }
  if (!input.reason?.trim()) {
    return { ok: false, error: { code: "validation/reason-required", message: "Reason is required." } }
  }
  return { ok: true }
}

export async function listScheduleRequests(): Promise<ScheduleRequest[]> {
  try {
    const snap = await getDocs(collection(db, "scheduleRequests"))
    return snap.docs.map((docRef) => {
      const data = docRef.data()
      return {
        id: docRef.id,
        dentistUid: typeof data.dentistUid === "string" ? data.dentistUid : "",
        date: typeof data.date === "string" ? data.date : "",
        start: typeof data.start === "string" ? data.start : "",
        end: typeof data.end === "string" ? data.end : "",
        reason: typeof data.reason === "string" ? data.reason : "",
        status: typeof data.status === "string" ? data.status : "pending",
        reviewedBy: typeof data.reviewedBy === "string" ? data.reviewedBy : "",
        reviewNote: typeof data.reviewNote === "string" ? data.reviewNote : "",
      } as ScheduleRequest
    })
  } catch (err) {
    throw makeError(err instanceof Error ? err.name : "unknown", err instanceof Error ? err.message : "Failed to list schedule requests.")
  }
}

export async function listMyScheduleRequests(dentistUid: string): Promise<ScheduleRequest[]> {
  try {
    const q = query(collection(db, "scheduleRequests"), where("dentistUid", "==", dentistUid))
    const snap = await getDocs(q)
    return snap.docs.map((docRef) => {
      const data = docRef.data()
      return {
        id: docRef.id,
        dentistUid: typeof data.dentistUid === "string" ? data.dentistUid : "",
        date: typeof data.date === "string" ? data.date : "",
        start: typeof data.start === "string" ? data.start : "",
        end: typeof data.end === "string" ? data.end : "",
        reason: typeof data.reason === "string" ? data.reason : "",
        status: typeof data.status === "string" ? data.status : "pending",
        reviewedBy: typeof data.reviewedBy === "string" ? data.reviewedBy : "",
        reviewNote: typeof data.reviewNote === "string" ? data.reviewNote : "",
      } as ScheduleRequest
    })
  } catch (err) {
    throw makeError(err instanceof Error ? err.name : "unknown", err instanceof Error ? err.message : "Failed to list my schedule requests.")
  }
}

export async function createScheduleRequest(input: ScheduleRequestInput): Promise<{ success: boolean; request?: ScheduleRequest; error?: { code: string; message: string } }> {
  const validated = validateRequestInput(input)
  if (!validated.ok) {
    return { success: false, error: validated.error }
  }

  try {
    const id = crypto.randomUUID()
    const request: ScheduleRequest = {
      id,
      dentistUid: input.dentistUid,
      date: input.date,
      start: input.start,
      end: input.end,
      reason: input.reason.trim(),
      status: "pending",
      reviewedBy: "",
      reviewNote: "",
    }

    await setDoc(docFn(db, "scheduleRequests", id), {
      dentistUid: input.dentistUid,
      date: input.date,
      start: input.start,
      end: input.end,
      reason: input.reason.trim(),
      status: "pending",
      reviewedBy: "",
      reviewNote: "",
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    return { success: true, request }
  } catch (err) {
    return {
      success: false,
      error: { code: err instanceof Error ? err.name : "unknown", message: err instanceof Error ? err.message : "Failed to create schedule request." },
    }
  }
}

export async function approveScheduleRequest(
  requestId: string,
  reviewerUid: string,
  reviewNote: string
): Promise<{ success: boolean; error?: { code: string; message: string } }> {
  try {
    const requestSnap = await getDoc(doc(db, "scheduleRequests", requestId))
    const requestData = requestSnap.data()
    if (!requestData) {
      return { success: false, error: { code: "validation/not-found", message: "Schedule request not found." } }
    }

    // Write request status and matching block atomically in one batch.
    const batch = writeBatch(db)
    batch.update(doc(db, "scheduleRequests", requestId), {
      status: "approved",
      reviewedBy: reviewerUid,
      reviewNote: reviewNote.trim() || "",
      updatedAt: new Date(),
    })

    batch.set(doc(db, "blocks", crypto.randomUUID()), {
      date: requestData.date,
      start: requestData.start,
      end: requestData.end,
      dentistUid: requestData.dentistUid,
      reason: `Schedule approved`,
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    await batch.commit()
    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: { code: err instanceof Error ? err.name : "unknown", message: err instanceof Error ? err.message : "Failed to approve schedule request." },
    }
  }
}

export async function declineScheduleRequest(
  requestId: string,
  reviewerUid: string,
  reviewNote: string
): Promise<{ success: boolean; error?: { code: string; message: string } }> {
  if (!reviewNote?.trim()) {
    return { success: false, error: { code: "validation/review-note-required", message: "A review note is required to decline a schedule request." } }
  }

  try {
    await updateDoc(doc(db, "scheduleRequests", requestId), {
      status: "declined",
      reviewedBy: reviewerUid,
      reviewNote: reviewNote.trim(),
      updatedAt: new Date(),
    })
    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: { code: err instanceof Error ? err.name : "unknown", message: err instanceof Error ? err.message : "Failed to decline schedule request." },
    }
  }
}
