import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore"
import { db } from "@/shared/firebase"
import type { ClinicSettings, ClinicSettingsResult } from "./types"
import { defaultClinicSettings } from "./types"

const CLINIC_SETTINGS_DOC = "clinic/settings"

export async function getClinicSettings(): Promise<ClinicSettingsResult<ClinicSettings>> {
  try {
    const snap = await getDoc(doc(db, CLINIC_SETTINGS_DOC))
    if (!snap.exists()) {
      return { success: true, data: defaultClinicSettings }
    }
    const data = snap.data()
    const result: ClinicSettings = {
      name: typeof data.name === "string" ? data.name : defaultClinicSettings.name,
      address: typeof data.address === "string" ? data.address : defaultClinicSettings.address,
      phone: typeof data.phone === "string" ? data.phone : defaultClinicSettings.phone,
      email: typeof data.email === "string" ? data.email : defaultClinicSettings.email,
      openDays: Array.isArray(data.openDays) && data.openDays.every((d) => typeof d === "number") ? data.openDays : defaultClinicSettings.openDays,
      openTime: typeof data.openTime === "string" ? data.openTime : defaultClinicSettings.openTime,
      closeTime: typeof data.closeTime === "string" ? data.closeTime : defaultClinicSettings.closeTime,
    }
    return { success: true, data: result }
  } catch (err) {
    return {
      success: false,
      error: { code: err instanceof Error ? err.name : "unknown", message: err instanceof Error ? err.message : "Failed to read clinic settings." },
    }
  }
}

export async function updateClinicSettings(settings: ClinicSettings): Promise<ClinicSettingsResult<void>> {
  try {
    const payload: Record<string, unknown> = {
      ...settings,
      updatedAt: new Date(),
    }

    const ref = doc(db, CLINIC_SETTINGS_DOC)
    const snap = await getDoc(ref)

    if (!snap.exists()) {
      payload.createdAt = new Date()
      await setDoc(ref, payload)
    } else {
      payload.createdAt = (snap.data() as Record<string, unknown>).createdAt ?? new Date()
      await updateDoc(ref, payload)
    }

    return { success: true, data: undefined }
  } catch (err) {
    return {
      success: false,
      error: { code: err instanceof Error ? err.name : "unknown", message: err instanceof Error ? err.message : "Failed to update clinic settings." },
    }
  }
}
