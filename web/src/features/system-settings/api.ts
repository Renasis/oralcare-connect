import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore"
import { db } from "@/shared/firebase"
import type {
  SystemSettings,
  SettingsDocument,
  SettingsServiceError,
  SettingsResult,
} from "./types"
import { defaultSettings } from "./types"

function documentToSettings(docRef: { id: string; data: () => Record<string, unknown> }): SystemSettings {
  const data = docRef.data()
  return {
    systemName: typeof data.systemName === "string" ? data.systemName : defaultSettings.systemName,
    shortName: typeof data.shortName === "string" ? data.shortName : defaultSettings.shortName,
    tagline: typeof data.tagline === "string" ? data.tagline : defaultSettings.tagline,
    logoData: typeof data.logoData === "string" ? data.logoData : defaultSettings.logoData,
    primaryColor: typeof data.primaryColor === "string" ? data.primaryColor : defaultSettings.primaryColor,
    accentColor: typeof data.accentColor === "string" ? data.accentColor : defaultSettings.accentColor,
  }
}

function makeError(code: string, message: string): SettingsServiceError {
  return { code, message }
}

const SETTINGS_DOC_PATH = "system/settings"

export async function getSettings(): Promise<SettingsResult<SystemSettings>> {
  try {
    const settingsRef = doc(db, SETTINGS_DOC_PATH)
    const snap = await getDoc(settingsRef)
    if (!snap.exists()) {
      return { success: true, data: defaultSettings }
    }
    return { success: true, data: documentToSettings(snap) }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to read system settings.",
      ),
    }
  }
}

export async function updateSettings(settings: SystemSettings): Promise<SettingsResult<void>> {
  try {
    const settingsRef = doc(db, SETTINGS_DOC_PATH)
    const snap = await getDoc(settingsRef)

    const payload: Partial<SettingsDocument> & SystemSettings = {
      ...settings,
      updatedAt: new Date(),
    }

    if (!snap.exists()) {
      payload.createdAt = new Date()
      await setDoc(settingsRef, payload)
    } else {
      payload.createdAt = (snap.data() as SettingsDocument).createdAt ?? new Date()
      await updateDoc(settingsRef, payload)
    }

    return { success: true, data: undefined }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to update system settings.",
      ),
    }
  }
}

export async function resetSettings(): Promise<SettingsResult<void>> {
  try {
    const settingsRef = doc(db, SETTINGS_DOC_PATH)
    const snap = await getDoc(settingsRef)

    const payload: Partial<SettingsDocument> & SystemSettings = {
      ...defaultSettings,
      updatedAt: new Date(),
    }

    if (!snap.exists()) {
      payload.createdAt = new Date()
      await setDoc(settingsRef, payload)
    } else {
      payload.createdAt = (snap.data() as SettingsDocument).createdAt ?? new Date()
      await updateDoc(settingsRef, payload)
    }

    return { success: true, data: undefined }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to reset system settings.",
      ),
    }
  }
}
