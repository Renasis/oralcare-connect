/**
 * Firestore rules unit tests using @firebase/rules-unit-testing with Node's
 * built-in test runner (`node:test`).
 *
 * Run against the emulator:
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node --experimental-strip-types --test firestore.rules.test.ts
 *
 * Covers: admin reads all users, user reads own, no cross reads, no writes,
 * all other collections denied.
 */
import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing"
import { before, after, beforeEach, describe, test } from "node:test"
import { readFileSync } from "fs"
import { join } from "path"
import { initializeApp } from "firebase-admin/app"
import { getFirestore } from "firebase-admin/firestore"

const rulesPath = join(import.meta.dirname, "..", "firestore.rules")
const rules = readFileSync(rulesPath, "utf8")

let testEnv: RulesTestEnvironment

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "demo-oralcare",
    firestore: {
      rules,
      host: "127.0.0.1",
      port: 8080,
    },
  })
})

after(async () => {
  await testEnv.cleanup()
})

beforeEach(async () => {
  await testEnv.clearFirestore()
})

function makeApp(uid: string, claims?: Record<string, unknown>) {
  return testEnv.authenticatedContext(uid, claims).firestore()
}

const adminUid = "admin-uid"
const staffUid = "staff-uid"
const dentist1Uid = "dentist1-uid"
const dentist2Uid = "dentist2-uid"
const patientUid = "patient-uid"
const disabledUid = "disabled-uid"

const seedData = {
  [adminUid]: { role: "admin", status: "active", fullName: "Ada Admin", email: "admin@example.test" },
  [staffUid]: { role: "staff", status: "active", fullName: "Sam Staff", email: "staff@example.test" },
  [dentist1Uid]: { role: "dentist", status: "active", fullName: "Dr. Dan", email: "dentist1@example.test" },
  [dentist2Uid]: { role: "dentist", status: "active", fullName: "Dr. Dara", email: "dentist2@example.test" },
  [patientUid]: { role: "patient", status: "active", fullName: "Paula Patient", email: "patient@example.test" },
  [disabledUid]: { role: "staff", status: "disabled", fullName: "Dee Disabled", email: "disabled@example.test" },
}

async function seedFirestore() {
  const adminApp = initializeApp({ projectId: "demo-oralcare" })
  const db = getFirestore()
  const batch = db.batch()
  for (const [uid, data] of Object.entries(seedData)) {
    batch.set(db.doc(`users/${uid}`), { ...data, createdAt: new Date(), updatedAt: new Date() })
  }
  await batch.commit()
}

describe("firestore.rules - users collection", () => {
  describe("admin reads", () => {
    beforeEach(seedFirestore)

    test("admin can read their own doc", async () => {
      const app = makeApp(adminUid, { role: "admin", status: "active" })
      await assertSucceeds(app.doc(`users/${adminUid}`).get())
    })

    test("admin can read any other user's doc", async () => {
      const app = makeApp(adminUid, { role: "admin", status: "active" })
      await assertSucceeds(app.doc(`users/${staffUid}`).get())
      await assertSucceeds(app.doc(`users/${patientUid}`).get())
      await assertSucceeds(app.doc(`users/${disabledUid}`).get())
    })
  })

  describe("non-admin reads", () => {
    beforeEach(seedFirestore)

    test("staff can read their own doc", async () => {
      const app = makeApp(staffUid, { role: "staff", status: "active" })
      await assertSucceeds(app.doc(`users/${staffUid}`).get())
    })

    test("dentist can read their own doc", async () => {
      const app = makeApp(dentist1Uid, { role: "dentist", status: "active" })
      await assertSucceeds(app.doc(`users/${dentist1Uid}`).get())
    })

    test("patient can read their own doc", async () => {
      const app = makeApp(patientUid, { role: "patient", status: "active" })
      await assertSucceeds(app.doc(`users/${patientUid}`).get())
    })

    test("staff cannot read another user's doc", async () => {
      const app = makeApp(staffUid, { role: "staff", status: "active" })
      await assertFails(app.doc(`users/${adminUid}`).get())
      await assertFails(app.doc(`users/${patientUid}`).get())
    })

    test("dentist cannot read another user's doc", async () => {
      const app = makeApp(dentist1Uid, { role: "dentist", status: "active" })
      await assertFails(app.doc(`users/${dentist2Uid}`).get())
    })

    test("patient cannot read another user's doc", async () => {
      const app = makeApp(patientUid, { role: "patient", status: "active" })
      await assertFails(app.doc(`users/${staffUid}`).get())
    })

    test("disabled user can read their own doc (rules don't check status)", async () => {
      const app = makeApp(disabledUid, { role: "staff", status: "disabled" })
      await assertSucceeds(app.doc(`users/${disabledUid}`).get())
    })
  })

  describe("writes are denied", () => {
    beforeEach(seedFirestore)

    test("admin cannot write any users doc", async () => {
      const app = makeApp(adminUid, { role: "admin", status: "active" })
      await assertFails(app.doc(`users/${staffUid}`).set({ role: "admin", status: "active" }))
      await assertFails(app.doc(`users/${adminUid}`).update({ role: "patient" }))
      await assertFails(app.doc(`users/${staffUid}`).delete())
    })

    test("staff cannot write users doc", async () => {
      const app = makeApp(staffUid, { role: "staff", status: "active" })
      await assertFails(app.doc(`users/${staffUid}`).set({ role: "staff", status: "active" }))
      await assertFails(app.doc(`users/${staffUid}`).update({ status: "disabled" }))
    })

    test("dentist cannot write users doc", async () => {
      const app = makeApp(dentist1Uid, { role: "dentist", status: "active" })
      await assertFails(app.doc(`users/${dentist1Uid}`).set({ role: "dentist", status: "active" }))
    })

    test("patient cannot write users doc", async () => {
      const app = makeApp(patientUid, { role: "patient", status: "active" })
      await assertFails(app.doc(`users/${patientUid}`).set({ role: "patient", status: "active" }))
    })
  })

  describe("other collections denied", () => {
    beforeEach(seedFirestore)

    test("admin cannot read patients collection", async () => {
      const app = makeApp(adminUid, { role: "admin", status: "active" })
      await assertFails(app.doc("patients/some-id").get())
    })

    test("staff cannot read appointments collection", async () => {
      const app = makeApp(staffUid, { role: "staff", status: "active" })
      await assertFails(app.doc("appointments/some-id").get())
    })
  })
})
