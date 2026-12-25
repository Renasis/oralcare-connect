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
  patientsDoc?: Partial<{
    uid: string
    fullName: string
    birthDate: string
    sex: string
    contactNo: string
    email: string
    address: string
    reviewedBy: string
    reviewNote: string
  }>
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
  {
    email: "pending-patient@example.test",
    password: "pending123",
    role: "patient",
    status: "pending",
    fullName: "Patricia Patient",
    patientsDoc: {
      uid: "{{uid}}",
      fullName: "Patricia Patient",
      birthDate: "1985-06-15",
      sex: "F",
      contactNo: "+1-555-0101",
      email: "pending-patient@example.test",
      address: "123 Smile Lane",
      reviewedBy: "",
      reviewNote: "",
    },
  },
  {
    email: "pending-patient-2@example.test",
    password: "pending123",
    role: "patient",
    status: "pending",
    fullName: "Robert Patient",
    patientsDoc: {
      uid: "{{uid}}",
      fullName: "Robert Patient",
      birthDate: "1978-03-22",
      sex: "M",
      contactNo: "+1-555-0202",
      email: "pending-patient-2@example.test",
      address: "456 Oak Street",
      reviewedBy: "",
      reviewNote: "",
    },
  },
  {
    email: "pending-patient-3@example.test",
    password: "pending123",
    role: "patient",
    status: "pending",
    fullName: "Maria Patient",
    patientsDoc: {
      uid: "{{uid}}",
      fullName: "Maria Patient",
      birthDate: "1992-11-08",
      sex: "F",
      contactNo: "+1-555-0303",
      email: "pending-patient-3@example.test",
      address: "789 Pine Road",
      reviewedBy: "",
      reviewNote: "",
    },
  },
  {
    email: "pending-patient-4@example.test",
    password: "pending123",
    role: "patient",
    status: "pending",
    fullName: "Lisa Patient",
    patientsDoc: {
      uid: "{{uid}}",
      fullName: "Lisa Patient",
      birthDate: "1988-07-19",
      sex: "F",
      contactNo: "+1-555-0404",
      email: "pending-patient-4@example.test",
      address: "321 Maple Drive",
      reviewedBy: "",
      reviewNote: "",
    },
  },
]

async function main() {
  // Initialize Admin SDK with emulator endpoints
  initializeApp({ projectId: "demo-oralcare" })

  const auth = getAuth()
  const db = getFirestore()

  // ---- Full wipe: ensure each seed run starts from a clean state ----
  // Deletes ALL auth users (not just seedAccounts) so leftover test-created
  // accounts (e.g. test-patient@example.test from smoke tests) cannot leak
  // into the next run when the emulator was not restarted in between.
  let wipePageToken: string | undefined = undefined
  for (;;) {
    const listResult = await auth.listUsers(1000, wipePageToken)
    for (const u of listResult.users) {
      await auth.deleteUser(u.uid).catch(() => { /* ignore */ })
      await db.doc(`users/${u.uid}`).delete().catch(() => { /* ignore */ })
      await db.doc(`patients/${u.uid}`).delete().catch(() => { /* ignore */ })
    }
    wipePageToken = listResult.pageToken
    if (!wipePageToken) break
  }
  console.log("Wiped all auth users.")

  // Clear transactional collections so each seed run starts from identical data.
  for (const coll of ["services", "patients", "blocks", "scheduleRequests", "dentists", "dentistSchedules"]) {
    const snap = await db.collection(coll).get()
    let count = 0
    for (const d of snap.docs) {
      await d.ref.delete()
      count++
    }
    console.log(`Cleared collection: ${coll} (${count} docs)`)
  }

  for (const account of seedAccounts) {
    // Delete existing user with same email (idempotent re-seed)
    try {
      const existing = await auth.getUserByEmail(account.email)
      await auth.deleteUser(existing.uid)
      await db.doc(`users/${existing.uid}`).delete()
      await db.doc(`patients/${existing.uid}`).delete()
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

    if (account.patientsDoc) {
      const patientsDoc = { ...account.patientsDoc } as Record<string, unknown>
      if (patientsDoc.uid === "{{uid}}") {
        patientsDoc.uid = userRecord.uid
      }
      await db.doc(`patients/${userRecord.uid}`).set(patientsDoc)
    }

    console.log(
      `Seeded ${account.role} (${account.status}): ${account.email} / ${account.password} [uid: ${userRecord.uid}]`,
    )
  }

  // ---- T4 seed data ----
  const dentist1 = await auth.getUserByEmail("dentist1@example.test")
  const dentist2 = await auth.getUserByEmail("dentist2@example.test")

  // Deterministic re-seed: clear stale dentist/schedule docs so every test:all run starts from identical data.
  const currentDentistUids = new Set([dentist1.uid, dentist2.uid])
  for (const coll of ["dentists", "dentistSchedules"]) {
    const snap = await db.collection(coll).get()
    for (const d of snap.docs) {
      if (!currentDentistUids.has(d.id)) await d.ref.delete()
    }
  }
  // Services
  const serviceDocs: Record<string, {
    name: string
    durationMin: number
    price: number
    specialty: string
    active: boolean
  }> = {
    "svc-consultation": { name: "Consultation", durationMin: 30, price: 5000, specialty: "General", active: true },
    "svc-cleaning": { name: "Cleaning", durationMin: 60, price: 8000, specialty: "General", active: true },
    "svc-braces": { name: "Braces adjustment", durationMin: 30, price: 12000, specialty: "Orthodontics", active: true },
  }
  for (const [id, data] of Object.entries(serviceDocs)) {
    await db.doc(`services/${id}`).set({
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
  }

  // Clinic settings
  await db.doc("clinic/settings").set({
    name: "OralCare Connect Clinic",
    address: "123 Smile Lane, Makati",
    phone: "+63-912-345-6789",
    email: "clinic@oralcare.test",
    openDays: [1, 2, 3, 4, 5, 6],
    openTime: "08:00",
    closeTime: "17:00",
    createdAt: new Date(),
    updatedAt: new Date(),
  })
  // Deterministic re-seed: clear transactional T4 collections so every test:all run starts from identical data.
  for (const coll of ["blocks", "scheduleRequests"]) {
    const snap = await db.collection(coll).get()
    for (const d of snap.docs) await d.ref.delete()
  }

  // Dentist specialties + weekly schedules
  const weeklyDays: Record<string, { start: string; end: string }> = {}
  for (const d of ["1", "2", "3", "4", "5", "6"]) {
    weeklyDays[d] = { start: "08:00", end: "17:00" }
  }

  const dentistSpecs: Array<{ user: { uid: string }; specialties: string[] }> = [
    { user: dentist1, specialties: ["General"] },
    { user: dentist2, specialties: ["Orthodontics"] },
  ]
  for (const { user, specialties } of dentistSpecs) {
    await db.doc(`dentists/${user.uid}`).set({
      displayName: specialties[0] === "General" ? "Dr. Dan Dentist" : "Dr. Dara Dentist",
      specialties,
      active: true,
    })
    await db.doc(`dentistSchedules/${user.uid}`).set({
      dentistUid: user.uid,
      days: weeklyDays,
    })
  }

  console.log("Seed complete.")
}

main().catch((err) => {
  console.error("Seed failed:", err)
  process.exit(1)
})
