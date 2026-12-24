import {
  doc,
  writeBatch,
  query,
  where,
  getDocs,
  getDoc,
  setDoc,
  collection,
  type DocumentData,
} from "firebase/firestore"
import { db } from "@/shared/firebase"
import type {
  PatientRecord,
  NewPatientInput,
  PendingPatient,
} from "./types"
import { createAccountShared } from "@/shared/createAccount"

function documentToPatientRecord(docRef: { id: string; data: () => DocumentData }): PatientRecord {
  const data = docRef.data()
  return {
    id: docRef.id,
    uid: typeof data.uid === "string" ? data.uid : "",
    fullName: typeof data.fullName === "string" ? data.fullName : "",
    birthDate: typeof data.birthDate === "string" ? data.birthDate : "",
    sex: typeof data.sex === "string" ? data.sex : "",
    contactNo: typeof data.contactNo === "string" ? data.contactNo : "",
    email: typeof data.email === "string" ? data.email : "",
    address: typeof data.address === "string" ? data.address : "",
    reviewedBy: typeof data.reviewedBy === "string" ? data.reviewedBy : undefined,
    reviewNote: typeof data.reviewNote === "string" ? data.reviewNote : undefined,
    status: "pending",
  }
}

function makeError(code: string, message: string): { code: string; message: string } {
  return { code, message }
}

async function patientStatusForUid(uid: string): Promise<string> {
  const snap = await getDoc(doc(db, "users", uid))
  if (!snap.exists()) {
    return "pending"
  }
  const status = snap.data().status
  return typeof status === "string" ? status : "pending"
}

export type PatientResult<T = void> = {
  success: true
  data: T
} | {
  success: false
  error: { code: string; message: string }
}

export async function listPatients(): Promise<PatientResult<PatientRecord[]>> {
  try {
    const snap = await getDocs(collection(db, "patients"))
    const patients = snap.docs.map(documentToPatientRecord)
    const withStatus = await Promise.all(
      patients.map(async (p) => {
        if (p.uid) {
          const status = await patientStatusForUid(p.uid)
          return { ...p, status: status as PatientRecord["status"] }
        }
        return p
      }),
    )
    withStatus.sort((a, b) => a.fullName.localeCompare(b.fullName))
    return { success: true, data: withStatus }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to list patients.",
      ),
    }
  }
}

export async function getPatient(id: string): Promise<PatientResult<PatientRecord | null>> {
  try {
    const snap = await getDoc(doc(db, "patients", id))
    if (!snap.exists()) {
      return { success: true, data: null }
    }
    const patient = documentToPatientRecord(snap)
    if (patient.uid) {
      const status = await patientStatusForUid(patient.uid)
      patient.status = status as PatientRecord["status"]
    }
    return { success: true, data: patient }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to load patient.",
      ),
    }
  }
}

export async function createPatientWalkIn(input: NewPatientInput): Promise<PatientResult<string>> {
  try {
    const id = crypto.randomUUID()
    await setDoc(doc(db, "patients", id), {
      uid: "",
      fullName: input.fullName.trim(),
      birthDate: input.birthDate,
      sex: input.sex,
      contactNo: input.contactNo.trim(),
      email: input.email?.trim() ?? "",
      address: input.address?.trim() ?? "",
      reviewedBy: "",
      reviewNote: "",
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    return { success: true, data: id }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to create patient record.",
      ),
    }
  }
}

export async function createPatientWithAccount(input: NewPatientInput): Promise<PatientResult<string>> {
  if (!input.email || !input.email.trim()) {
    return {
      success: false,
      error: makeError("validation/email-required", "Email is required to create a patient account."),
    }
  }

  const result = await createAccountShared({
    email: input.email!.trim(),
    fullName: input.fullName.trim(),
    role: "patient",
    status: "pending",
    extraWrites: (batch, uid) => {
      batch.set(doc(db, "patients", uid), {
        uid,
        fullName: input.fullName.trim(),
        birthDate: input.birthDate,
        sex: input.sex,
        contactNo: input.contactNo.trim(),
        email: input.email!.trim(),
        address: input.address?.trim() ?? "",
        reviewedBy: "",
        reviewNote: "",
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    },
  })

  return result
}

export async function acceptPatient(uid: string, reviewerUid: string): Promise<PatientResult<void>> {
  try {
    const batch = writeBatch(db)
    batch.update(doc(db, "users", uid), {
      status: "active",
      updatedAt: new Date(),
    })
    batch.update(doc(db, "patients", uid), {
      reviewedBy: reviewerUid,
      reviewNote: "",
    })
    await batch.commit()
    return { success: true, data: undefined }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to accept patient.",
      ),
    }
  }
}

export async function rejectPatient(
  uid: string,
  reviewerUid: string,
  reason: string,
): Promise<PatientResult<void>> {
  try {
    const batch = writeBatch(db)
    batch.update(doc(db, "users", uid), {
      status: "rejected",
      updatedAt: new Date(),
    })
    batch.update(doc(db, "patients", uid), {
      reviewedBy: reviewerUid,
      reviewNote: reason.trim(),
    })
    await batch.commit()
    return { success: true, data: undefined }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to reject patient.",
      ),
    }
  }
}

export async function listPendingPatients(): Promise<PatientResult<PendingPatient[]>> {
  try {
    const q = query(
      collection(db, "users"),
      where("role", "==", "patient"),
      where("status", "==", "pending"),
    )
    const snap = await getDocs(q)
    const pending: PendingPatient[] = []
    const seenUids = new Set<string>()
    for (const docRef of snap.docs) {
      if (seenUids.has(docRef.id)) continue
      seenUids.add(docRef.id)
      const data = docRef.data()
      const patientRef = doc(db, "patients", docRef.id)
      const patientSnap = await getDoc(patientRef)
      if (patientSnap.exists()) {
        const p = patientSnap.data()
        pending.push({
          uid: docRef.id,
          fullName: typeof p.fullName === "string" ? p.fullName : data.fullName ?? "",
          birthDate: typeof p.birthDate === "string" ? p.birthDate : "",
          sex: typeof p.sex === "string" ? p.sex : "",
          contactNo: typeof p.contactNo === "string" ? p.contactNo : "",
          email: typeof p.email === "string" ? p.email : data.email ?? "",
        })
      } else {
        pending.push({
          uid: docRef.id,
          fullName: typeof data.fullName === "string" ? data.fullName : "",
          birthDate: "",
          sex: "",
          contactNo: "",
          email: typeof data.email === "string" ? data.email : "",
        })
      }
    }
    pending.sort((a, b) => a.fullName.localeCompare(b.fullName))
    return { success: true, data: pending }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to load pending patients.",
      ),
    }
  }
}
