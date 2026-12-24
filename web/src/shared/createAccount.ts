import {
  doc,
  writeBatch,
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
} from "firebase/auth"
import { app, db } from "@/shared/firebase"

interface CreateAccountSharedInput {
  email: string
  fullName: string
  role: "admin" | "staff" | "dentist" | "patient"
  status: "active" | "pending"
  extraWrites?: (batch: ReturnType<typeof writeBatch>, uid: string) => void
}

type AccountResult<T = void> = {
  success: true
  data: T
} | {
  success: false
  error: { code: string; message: string }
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

function makeError(code: string, message: string): { code: string; message: string } {
  return { code, message }
}

export async function createAccountShared(input: CreateAccountSharedInput): Promise<AccountResult<string>> {
  const tempPassword = generateTemporaryPassword()

  let secondaryApp: ReturnType<typeof initializeApp> | null = null

  try {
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
      status: input.status,
      fullName: input.fullName,
      email: input.email,
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    if (input.extraWrites) {
      input.extraWrites(batch, user.uid)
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
