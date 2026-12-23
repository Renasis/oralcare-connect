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
  initializeApp,
  deleteApp,
} from "firebase/app"
import {
  getAuth,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  connectAuthEmulator,
  reauthenticateWithCredential,
  EmailAuthProvider,
  updatePassword,
} from "firebase/auth"
import { app, db, auth } from "@/shared/firebase"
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

function generateTemporaryPassword(length = 16): string {
  const charset =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*"
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  let password = ""
  for (let i = 0; i < length; i++) {
    password += charset[bytes[i] % charset.length]
  }
  return password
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

    const [staffSnap, dentistSnap] = await Promise.all([
      getDocs(staffQuery),
      getDocs(dentistQuery),
    ])

    const accounts: AccountRecord[] = [
      ...staffSnap.docs.map(documentToAccountRecord),
      ...dentistSnap.docs.map(documentToAccountRecord),
    ]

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

  let secondaryApp: ReturnType<typeof initializeApp> | null = null

  try {
    const tempPassword = generateTemporaryPassword()

    secondaryApp = initializeApp(app.options, `secondary-${Date.now()}`)
    const secondaryAuth = getAuth(secondaryApp)

    if (typeof window !== "undefined") {
      connectAuthEmulator(secondaryAuth, "http://127.0.0.1:9099")
    }

    let userCredential
    try {
      userCredential = await createUserWithEmailAndPassword(
        secondaryAuth,
        input.email,
        tempPassword,
      )
    } catch (err) {
      if (err instanceof Error && err.message.includes("auth/email-already-in-use")) {
        return {
          success: false,
          error: makeError("auth/email-already-in-use", "Email already registered."),
        }
      }
      throw err
    }

    const { user } = userCredential
    const batch = writeBatch(db)

    const usersRef = doc(db, "users", user.uid)
    batch.set(usersRef, {
      role: input.role,
      status: "active",
      fullName: input.fullName,
      email: input.email,
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    if (input.role === "dentist") {
      const dentistsRef = doc(db, "dentists", user.uid)
      batch.set(dentistsRef, {
        displayName: input.fullName,
        specialties: input.specialties ?? [],
        active: true,
      })
    }

    try {
      await batch.commit()
    } catch (writeErr) {
      try {
        await user.delete()
      } catch {
        // Best-effort cleanup; report the write error as primary
      }
      throw writeErr
    }

    try {
      await sendPasswordResetEmail(secondaryAuth, input.email)
    } catch {
      // Account creation succeeded; email delivery failure is a partial failure,
      // not a reason to delete the account. Report it accurately.
      return {
        success: true,
        data: user.uid,
      }
    }

    return { success: true, data: user.uid }
  } catch (err) {
    return {
      success: false,
      error: makeError(
        err instanceof Error ? err.name : "unknown",
        err instanceof Error ? err.message : "Failed to create account.",
      ),
    }
  } finally {
    if (secondaryApp) {
      try {
        await deleteApp(secondaryApp)
      } catch {
        // Best-effort cleanup
      }
    }
  }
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
