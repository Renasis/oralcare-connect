/**
 * Emulator-only seed script. Creates fake Auth accounts and matching
 * users/{uid} Firestore documents in the Firebase Emulator Suite.
 *
 * Refuses to run unless the Auth emulator is in use (FIREBASE_AUTH_EMULATOR_HOST set).
 *
 * Usage:
 *   FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 node --experimental-strip-types scripts/seed-emulator.ts
 */
import { initializeApp } from "firebase-admin/app"
import { getAuth } from "firebase-admin/auth"
import { getFirestore } from "firebase-admin/firestore"

const EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST

if (!EMULATOR_HOST) {
  console.error(
    "ERROR: This script only runs against the Firebase Emulator Suite.\n" +
      "Set FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 before running.",
  )
  process.exit(1)
}

if (EMULATOR_HOST.startsWith("0.0.0.0") || !EMULATOR_HOST.includes("127.0.0.1")) {
  // Allow any host but warn if it looks unusual
  console.warn(`WARNING: FIREBASE_AUTH_EMULATOR_HOST is "${EMULATOR_HOST}".`)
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
]

async function main() {
  initializeApp({ projectId: "demo-oralcare" })

  const auth = getAuth()
  const db = getFirestore()

  for (const account of seedAccounts) {
    // Delete existing user with same email (idempotent re-seed)
    try {
      const existing = await auth.getUserByEmail(account.email)
      await auth.deleteUser(existing.uid)
      await db.doc(`users/${existing.uid}`).delete()
    } catch {
      // No existing user; continue.
    }

    const userRecord = await auth.createUser({
      email: account.email,
      password: account.password,
      emailVerified: true,
    })

    await auth.setCustomUserClaims(userRecord.uid, {
      role: account.role,
      status: account.status,
    })

    await db.doc(`users/${userRecord.uid}`).set({
      role: account.role,
      status: account.status,
      fullName: account.fullName,
      email: account.email,
      createdAt: new Date(),
      updatedAt: new Date(),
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
