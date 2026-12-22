/**
 * Emulator-only seed script. Creates fake Auth accounts and matching
 * users/{uid} Firestore documents in the Firebase Emulator Suite.
 *
 * Refuses to run unless both emulators are configured via env vars.
 *
 * Usage:
 *   FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
 *   node --experimental-strip-types scripts/seed-emulator.ts
 */
import { initializeApp } from "firebase-admin/app"
import { getAuth } from "firebase-admin/auth"
import { getFirestore } from "firebase-admin/firestore"

const AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST
const FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST

if (!AUTH_EMULATOR_HOST) {
  console.error(
    "ERROR: This script only runs against the Firebase Emulator Suite.\n" +
      "Set FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 before running.",
  )
  process.exit(1)
}

if (!FIRESTORE_EMULATOR_HOST) {
  console.error(
    "ERROR: Firestore emulator not configured.\n" +
      "Set FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 before running.",
  )
  process.exit(1)
}

interface SeedAccount {
  email: string
  password: string
  role: "admin" | "staff" | "dentist" | "patient"
  status: "active" | "disabled" | "pending" | "rejected"
  fullName: string
}

const seedAccounts: SeedAccount[] = [
  {
    email: "admin@example.test",
    password: "admin123",
    role: "admin",
    status: "active",
    fullName: "Ada Admin",
  },
  {
    email: "staff@example.test",
    password: "staff123",
    role: "staff",
    status: "active",
    fullName: "Sam Staff",
  },
  {
    email: "dentist1@example.test",
    password: "dentist123",
    role: "dentist",
    status: "active",
    fullName: "Dr. Dan Dentist",
  },
  {
    email: "dentist2@example.test",
    password: "dentist123",
    role: "dentist",
    status: "active",
    fullName: "Dr. Dara Dentist",
  },
  {
    email: "patient@example.test",
    password: "patient123",
    role: "patient",
    status: "active",
    fullName: "Paula Patient",
  },
  {
    email: "disabled@example.test",
    password: "disabled123",
    role: "staff",
    status: "disabled",
    fullName: "Dee Disabled",
  },
  {
    email: "pending@example.test",
    password: "pending123",
    role: "staff",
    status: "pending",
    fullName: "Pat Pending",
  },
]

async function main() {
  // Initialize Admin SDK with emulator endpoints
  initializeApp({ projectId: "demo-oralcare" })

  const auth = getAuth()
  const db = getFirestore()

  for (const account of seedAccounts) {
    // Delete existing user with same email (idempotent re-seed)
    try {
      const existing = await auth.getUserByEmail(account.email)
      await auth.deleteUser(existing.uid)
      await db.doc(`users/${existing.uid}`).delete()
      console.log(`Deleted existing: ${account.email} (uid: ${existing.uid})`)
    } catch (err) {
      // No existing user; continue
      const code = (err as { code?: string }).code
      if (code && code !== "auth/user-not-found") {
        console.warn(`Warning while deleting ${account.email}:`, code)
      }
    }

    const userRecord = await auth.createUser({
      email: account.email,
      password: account.password,
      emailVerified: true,
    })

    const now = new Date()
    await db.doc(`users/${userRecord.uid}`).set({
      role: account.role,
      status: account.status,
      fullName: account.fullName,
      email: account.email,
      createdAt: now,
      updatedAt: now,
    })

    console.log(
      `Seeded ${account.role} (${account.status}): ${account.email} / ${account.password} [uid: ${userRecord.uid}]`,
    )
  }

  console.log("Seed complete.")
}

main().catch((err) => {
  console.error("Seed failed:", err)
  process.exit(1)
})
