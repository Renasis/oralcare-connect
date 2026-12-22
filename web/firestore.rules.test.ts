/**
 * Firestore rules unit tests using @firebase/rules-unit-testing with Node's
 * built-in test runner (`node:test`).
 *
 * Run against the emulator (from web/):
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node --experimental-strip-types --test firestore.rules.test.ts
 *
 * Roles and status come from the users/{uid} doc (get()/exists()), NOT custom
 * claims — Spark plan, no server. A user with no users doc or a non-active
 * status gets nothing except reading their own users doc.
 *
 * Covers: active admin reads all; non-admins read own only; disabled admin
 * refused; no-doc user refused; writes denied including self role/status
 * changes and self-creation as admin/staff; all other collections denied.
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
import { initializeApp, getApps } from "firebase-admin/app"
import { getFirestore } from "firebase-admin/firestore"

const rulesPath = join(import.meta.dirname, "..", "firestore.rules")
const rules = readFileSync(rulesPath, "utf8")

let testEnv: RulesTestEnvironment
let adminDb: ReturnType<typeof getFirestore>

before(async () => {
  const app = getApps().length === 0 ? initializeApp({ projectId: "demo-oralcare" }) : getApps()[0]
  adminDb = getFirestore(app)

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

function makeApp(uid: string) {
  return testEnv.authenticatedContext(uid).firestore()
}

const adminUid = "admin-uid"
const staffUid = "staff-uid"
const dentist1Uid = "dentist1-uid"
const dentist2Uid = "dentist2-uid"
const patientUid = "patient-uid"
const disabledUid = "disabled-uid" // staff, disabled
const disabledAdminUid = "disabled-admin-uid" // admin, disabled
const noDocUid = "no-doc-uid" // signed in, no users doc at all

const seedData: Record<string, Record<string, string>> = {
  [adminUid]: { role: "admin", status: "active", fullName: "Ada Admin", email: "admin@example.test" },
  [staffUid]: { role: "staff", status: "active", fullName: "Sam Staff", email: "staff@example.test" },
  [dentist1Uid]: { role: "dentist", status: "active", fullName: "Dr. Dan", email: "dentist1@example.test" },
  [dentist2Uid]: { role: "dentist", status: "active", fullName: "Dr. Dara", email: "dentist2@example.test" },
  [patientUid]: { role: "patient", status: "active", fullName: "Paula Patient", email: "patient@example.test" },
  [disabledUid]: { role: "staff", status: "disabled", fullName: "Dee Disabled", email: "disabled@example.test" },
  [disabledAdminUid]: { role: "admin", status: "disabled", fullName: "Donna Disabled-Admin", email: "disabled-admin@example.test" },
}

async function seedFirestore() {
  const batch = adminDb.batch()
  for (const [uid, data] of Object.entries(seedData)) {
    batch.set(adminDb.doc(`users/${uid}`), { ...data, createdAt: new Date(), updatedAt: new Date() })
  }
  await batch.commit()
}

describe("firestore.rules - users collection (roles from users doc, no custom claims)", () => {
  describe("active admin reads", () => {
    beforeEach(seedFirestore)

    test("admin can read their own doc", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(app.doc(`users/${adminUid}`).get())
    })

    test("admin can read any other user's doc", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(app.doc(`users/${staffUid}`).get())
      await assertSucceeds(app.doc(`users/${patientUid}`).get())
      await assertSucceeds(app.doc(`users/${disabledUid}`).get())
    })
  })

  describe("own-doc read is always allowed for signed-in users", () => {
    beforeEach(seedFirestore)

    test("staff can read their own doc", async () => {
      const app = makeApp(staffUid)
      await assertSucceeds(app.doc(`users/${staffUid}`).get())
    })

    test("dentist can read their own doc", async () => {
      const app = makeApp(dentist1Uid)
      await assertSucceeds(app.doc(`users/${dentist1Uid}`).get())
    })

    test("patient can read their own doc", async () => {
      const app = makeApp(patientUid)
      await assertSucceeds(app.doc(`users/${patientUid}`).get())
    })

    test("disabled staff can still read their own doc", async () => {
      const app = makeApp(disabledUid)
      await assertSucceeds(app.doc(`users/${disabledUid}`).get())
    })

    test("disabled admin can still read their own doc", async () => {
      const app = makeApp(disabledAdminUid)
      await assertSucceeds(app.doc(`users/${disabledAdminUid}`).get())
    })

    test("signed-in user with no users doc reads their own (empty) doc", async () => {
      const app = makeApp(noDocUid)
      await assertSucceeds(app.doc(`users/${noDocUid}`).get())
    })
  })

  describe("disabled admin is refused", () => {
    beforeEach(seedFirestore)

    test("disabled admin cannot read another user's doc", async () => {
      const app = makeApp(disabledAdminUid)
      await assertFails(app.doc(`users/${staffUid}`).get())
    })
  })

  describe("user with no users doc is refused", () => {
    beforeEach(seedFirestore)

    test("no-doc user cannot read another user's doc", async () => {
      const app = makeApp(noDocUid)
      await assertFails(app.doc(`users/${staffUid}`).get())
    })
  })

  describe("non-admin reads", () => {
    beforeEach(seedFirestore)

    test("staff cannot read another user's doc", async () => {
      const app = makeApp(staffUid)
      await assertFails(app.doc(`users/${adminUid}`).get())
      await assertFails(app.doc(`users/${patientUid}`).get())
    })

    test("dentist cannot read another dentist's doc", async () => {
      const app = makeApp(dentist1Uid)
      await assertFails(app.doc(`users/${dentist2Uid}`).get())
    })

    test("patient cannot read another user's doc", async () => {
      const app = makeApp(patientUid)
      await assertFails(app.doc(`users/${staffUid}`).get())
    })

    test("disabled staff cannot read another user's doc", async () => {
      const app = makeApp(disabledUid)
      await assertFails(app.doc(`users/${adminUid}`).get())
    })
  })

  describe("writes are denied", () => {
    beforeEach(seedFirestore)

    test("admin cannot write any users doc", async () => {
      const app = makeApp(adminUid)
      await assertFails(app.doc(`users/${staffUid}`).set({ role: "admin", status: "active" }))
      await assertFails(app.doc(`users/${adminUid}`).update({ role: "patient" }))
      await assertFails(app.doc(`users/${staffUid}`).delete())
    })

    test("staff cannot change own role", async () => {
      const app = makeApp(staffUid)
      await assertFails(app.doc(`users/${staffUid}`).update({ role: "admin" }))
    })

    test("staff cannot change own status", async () => {
      const app = makeApp(staffUid)
      await assertFails(app.doc(`users/${staffUid}`).update({ status: "disabled" }))
    })

    test("dentist cannot write users doc", async () => {
      const app = makeApp(dentist1Uid)
      await assertFails(app.doc(`users/${dentist1Uid}`).set({ role: "dentist", status: "active" }))
    })

    test("patient cannot write users doc", async () => {
      const app = makeApp(patientUid)
      await assertFails(app.doc(`users/${patientUid}`).set({ role: "patient", status: "active" }))
    })
  })

  describe("self-creation as admin or staff is refused (no users doc)", () => {
    beforeEach(seedFirestore)

    test("no-doc user cannot create themselves as admin", async () => {
      const app = makeApp(noDocUid)
      await assertFails(app.doc(`users/${noDocUid}`).set({
        role: "admin",
        status: "active",
        fullName: "Evil NoDoc",
        email: "no-doc@example.test",
      }))
    })

    test("no-doc user cannot create themselves as staff", async () => {
      const app = makeApp(noDocUid)
      await assertFails(app.doc(`users/${noDocUid}`).set({
        role: "staff",
        status: "active",
        fullName: "Evil NoDoc",
        email: "no-doc@example.test",
      }))
    })
  })

  describe("other collections denied", () => {
    beforeEach(seedFirestore)

    test("admin cannot read patients collection", async () => {
      const app = makeApp(adminUid)
      await assertFails(app.doc("patients/some-id").get())
    })

    test("staff cannot read appointments collection", async () => {
      const app = makeApp(staffUid)
      await assertFails(app.doc("appointments/some-id").get())
    })
  })
})
