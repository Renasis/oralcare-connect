import {
  doc,
  writeBatch,
  updateDoc,
  query,
  where,
  getDocs,
  collection,
  type DocumentData,
} from "firebase/firestore"
import {
  reauthenticateWithCredential,
  EmailAuthProvider,
  updatePassword,
} from "firebase/auth"
import { db, auth } from "@/shared/firebase"
import { createAccountShared } from "@/shared/createAccount"
import type {
  AccountRecord,
  CreateAccountInput,
  AccountServiceError,
  AccountResult,
  ChangePasswordInput,
  UpdateProfileInput,
} from "./types"

function documentToAccountRecord(docRef: { id: string; data: () => DocumentData }): AccountRecord {
  const data = docRef.data()
  return {
    uid: docRef.id,
    email: data.email ?? "",
    role: data.role ?? "patient",
    status: data.status ?? "pending",
    fullName: data.fullName ?? "",
    createdAt: data.createdAt?.toDate?.() ?? new Date(),
    updatedAt: data.updatedAt?.toDate?.() ?? new Date(),
  }
}

function isStrongPassword(password: string): boolean {
  return /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password)
}

function makeError(code: string, message: string): AccountServiceError {
  return { code, message }
}

export async function listAccounts(): Promise<AccountResult<AccountRecord[]>> {
  try {
    const staffQuery = query(collection(db, "users"), where("role", "==", "staff"))
    const dentistQuery = query(collection(db, "users"), where("role", "==", "dentist"))

    const [staffSnap, dentistSnap, dentistsSnap] = await Promise.all([
      getDocs(staffQuery),
      getDocs(dentistQuery),
      getDocs(collection(db, "dentists")),
    ])

    const accounts: AccountRecord[] = [
      ...staffSnap.docs.map(documentToAccountRecord),
      ...dentistSnap.docs.map(documentToAccountRecord),
    ]

    const dentists = new Map<string, string[]>()
    dentistsSnap.forEach((docSnap) => {
      const data = docSnap.data()
      if (Array.isArray(data.specialties)) {
        dentists.set(docSnap.id, data.specialties.filter((s): s is string => typeof s === "string"))
      }
    })

    for (const account of accounts) {
      if (account.role === "dentist") {
        const specialties = dentists.get(account.uid)
        if (specialties) {
          account.specialties = specialties
        }
      }
    }

    accounts.sort((a, b) => a.fullName.localeCompare(b.fullName))

    return { success: true, data: accounts }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to list accounts.",
      ),
    }
  }
}

export async function createAccount(input: CreateAccountInput): Promise<AccountResult<string>> {
  if (input.role === "dentist") {
    if (!Array.isArray(input.specialties)) {
      return {
        success: false,
        error: makeError("validation/invalid-specialties", "Specialties must be an array."),
      }
    }
    for (const specialty of input.specialties) {
      if (typeof specialty !== "string") {
        return {
          success: false,
          error: makeError("validation/invalid-specialty", "Each specialty must be a string."),
        }
      }
    }
  }

  let status: "active" | "pending" = "active"
  if (input.role === "patient") {
    status = "pending"
  }

  let extraWrites: ((batch: ReturnType<typeof writeBatch>, uid: string) => void) | undefined
  if (input.role === "dentist") {
    extraWrites = (
      batch: ReturnType<typeof writeBatch>,
      uid: string,
    ) => {
      const dentistsRef = doc(db, "dentists", uid)
      batch.set(dentistsRef, {
        displayName: input.fullName,
        specialties: input.specialties ?? [],
        active: true,
      })
    }
  }

  const result = await createAccountShared({
    email: input.email,
    fullName: input.fullName,
    role: input.role,
    status,
    extraWrites,
  })

  return result
}

export async function disableAccount(uid: string): Promise<AccountResult<void>> {
  try {
    await updateDoc(doc(db, "users", uid), {
      status: "disabled",
      updatedAt: new Date(),
    })
    return { success: true, data: undefined }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to disable account.",
      ),
    }
  }
}

export async function enableAccount(uid: string): Promise<AccountResult<void>> {
  try {
    await updateDoc(doc(db, "users", uid), {
      status: "active",
      updatedAt: new Date(),
    })
    return { success: true, data: undefined }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to enable account.",
      ),
    }
  }
}

export async function updateProfile(input: UpdateProfileInput): Promise<AccountResult<void>> {
  try {
    const currentUser = auth.currentUser
    if (!currentUser) {
      return {
        success: false,
        error: makeError("auth/not-authenticated", "No user is signed in."),
      }
    }

    await updateDoc(doc(db, "users", currentUser.uid), {
      fullName: input.fullName,
      updatedAt: new Date(),
    })

    return { success: true, data: undefined }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to update profile.",
      ),
    }
  }
}

export async function updateAccountSpecialties(uid: string, specialties: string[]): Promise<AccountResult<void>> {
  try {
    await updateDoc(doc(db, "dentists", uid), {
      specialties: specialties,
    })
    return { success: true, data: undefined }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to update account specialties.",
      ),
    }
  }
}

export async function changePassword(input: ChangePasswordInput): Promise<AccountResult<void>> {
  try {
    if (!isStrongPassword(input.newPassword)) {
      return {
        success: false,
        error: makeError(
          "auth/weak-password",
          "New password must be at least 8 characters and include both letters and numbers.",
        ),
      }
    }

    const currentUser = auth.currentUser
    if (!currentUser || !currentUser.email) {
      return {
        success: false,
        error: makeError("auth/not-authenticated", "No user is signed in."),
      }
    }

    const credential = EmailAuthProvider.credential(
      currentUser.email,
      input.currentPassword,
    )

    await reauthenticateWithCredential(currentUser, credential)
    await updatePassword(currentUser, input.newPassword)

    return { success: true, data: undefined }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to change password.",
      ),
    }
  }
}
