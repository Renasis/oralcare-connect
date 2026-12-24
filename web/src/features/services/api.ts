import { doc, getDoc, getDocs, collection, setDoc, updateDoc, type DocumentData } from "firebase/firestore"
import { db } from "@/shared/firebase"
import type { ServiceRecord, ServiceInput, ServiceServiceError, ServiceResult } from "./types"
import { validateServiceInput } from "./types"
import type { Specialty } from "@/shared/specialties"

function documentToServiceRecord(docRef: { id: string; data: () => DocumentData }): ServiceRecord | null {
  const data = docRef.data()
  if (!data) return null
  return {
    id: docRef.id,
    name: typeof data.name === "string" ? data.name : "",
    durationMin: (typeof data.durationMin === "number" ? data.durationMin : 30) as ServiceRecord["durationMin"],
    price: typeof data.price === "number" && data.price >= 0 ? data.price : 0,
    specialty: (typeof data.specialty === "string" ? data.specialty : "General") as Specialty,
    active: typeof data.active === "boolean" ? data.active : false,
  }
}

function makeError(code: string, message: string): ServiceServiceError {
  return { code, message }
}

export async function listServices(): Promise<ServiceResult<ServiceRecord[]>> {
  try {
    const snap = await getDocs(collection(db, "services"))
    const services = snap.docs
      .map((d) => documentToServiceRecord({ id: d.id, data: () => d.data() as DocumentData }))
      .filter(Boolean) as ServiceRecord[]
    services.sort((a, b) => a.name.localeCompare(b.name))
    return { success: true, data: services }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to list services.",
      ),
    }
  }
}

export async function createService(input: ServiceInput): Promise<ServiceResult<string>> {
  const validated = validateServiceInput(input)
  if (typeof validated === "object" && "code" in validated) {
    return { success: false, error: validated }
  }

  try {
    const id = crypto.randomUUID()
    await setDoc(doc(db, "services", id), {
      name: validated.name.trim(),
      durationMin: validated.durationMin,
      price: validated.price,
      specialty: validated.specialty,
      active: validated.active,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    return { success: true, data: id }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to create service.",
      ),
    }
  }
}

export async function updateService(id: string, input: ServiceInput): Promise<ServiceResult<void>> {
  const validated = validateServiceInput(input)
  if (typeof validated === "object" && "code" in validated) {
    return { success: false, error: validated }
  }

  try {
    const ref = doc(db, "services", id)
    const snap = await getDoc(ref)
    if (!snap.exists()) {
      return { success: false, error: makeError("validation/service-not-found", "Service not found.") }
    }
    await updateDoc(ref, {
      name: validated.name.trim(),
      durationMin: validated.durationMin,
      price: validated.price,
      specialty: validated.specialty,
      active: validated.active,
      updatedAt: new Date(),
    })
    return { success: true, data: undefined }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to update service.",
      ),
    }
  }
}

export async function setServiceActive(id: string, active: boolean): Promise<ServiceResult<void>> {
  try {
    const ref = doc(db, "services", id)
    const snap = await getDoc(ref)
    if (!snap.exists()) {
      return { success: false, error: makeError("validation/service-not-found", "Service not found.") }
    }
    await updateDoc(ref, {
      active,
      updatedAt: new Date(),
    })
    return { success: true, data: undefined }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to set service active status.",
      ),
    }
  }
}
