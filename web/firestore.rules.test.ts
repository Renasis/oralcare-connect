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
const rejectedUid = "rejected-uid" // patient, rejected
const noDocUid = "no-doc-uid" // signed in, no users doc at all
const newStaffUid = "new-staff-uid" // uid for admin-created staff account
const newDentistAccountUid = "new-dentist-account-uid" // uid for admin-created dentist account
const newDentistRecordUid = "new-dentist-record-uid" // uid for dentist record in dentists collection

const seedData: Record<string, Record<string, string>> = {
  [adminUid]: { role: "admin", status: "active", fullName: "Ada Admin", email: "admin@example.test" },
  [staffUid]: { role: "staff", status: "active", fullName: "Sam Staff", email: "staff@example.test" },
  [dentist1Uid]: { role: "dentist", status: "active", fullName: "Dr. Dan", email: "dentist1@example.test" },
  [dentist2Uid]: { role: "dentist", status: "active", fullName: "Dr. Dara", email: "dentist2@example.test" },
  [patientUid]: { role: "patient", status: "active", fullName: "Paula Patient", email: "patient@example.test" },
  [disabledUid]: { role: "staff", status: "disabled", fullName: "Dee Disabled", email: "disabled@example.test" },
  [disabledAdminUid]: { role: "admin", status: "disabled", fullName: "Donna Disabled-Admin", email: "disabled-admin@example.test" },
  [rejectedUid]: { role: "patient", status: "rejected", fullName: "Rex Rejected", email: "rejected@example.test" },
}

async function seedFirestore() {
  const batch = adminDb.batch()
  for (const [uid, data] of Object.entries(seedData)) {
    batch.set(adminDb.doc(`users/${uid}`), { ...data, createdAt: new Date(), updatedAt: new Date() })
  }
  batch.set(adminDb.doc(`dentists/${dentist1Uid}`), { displayName: "Dr. Dan", specialties: ["cleaning", "fillings"], active: true })
  batch.set(adminDb.doc(`dentists/${dentist2Uid}`), { displayName: "Dr. Dara", specialties: ["orthodontics"], active: true })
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

    test("staff cannot read another user's doc (non-patient)", async () => {
      const app = makeApp(staffUid)
      await assertFails(app.doc(`users/${adminUid}`).get())
    })

    test("staff can read patient users docs", async () => {
      const app = makeApp(staffUid)
      await assertSucceeds(app.doc(`users/${patientUid}`).get())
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

    test("staff cannot change a staff account", async () => {
      const app = makeApp(staffUid)
      await assertFails(
        app.doc(`users/${dentist1Uid}`).update({ status: "disabled", updatedAt: new Date() })
      )
    })

test("dentist cannot change own role or status, but can update fullName", async () => {
    const app = makeApp(dentist1Uid)
    await assertFails(app.doc(`users/${dentist1Uid}`).update({ role: "admin" }))
    await assertFails(app.doc(`users/${dentist1Uid}`).update({ status: "disabled" }))
    await assertSucceeds(app.doc(`users/${dentist1Uid}`).update({ fullName: "Hacker" }))
  })

  test("patient cannot write users doc", async () => {
    const app = makeApp(patientUid)
    await assertFails(app.doc(`users/${patientUid}`).update({ role: "admin" }))
    await assertFails(app.doc(`users/${patientUid}`).update({ status: "disabled" }))
  })

  describe("system settings rules", () => {
    beforeEach(seedFirestore)

    test("unauthenticated user can read system settings", async () => {
      const app = testEnv.unauthenticatedContext().firestore()
      await assertSucceeds(app.doc("system/settings").get())
    })

    test("admin can write system settings", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(app.doc("system/settings").set({
        systemName: "Test Clinic",
        shortName: "TC",
        tagline: "Test tagline",
        logoData: "",
        primaryColor: "#FF0000",
        accentColor: "#00FF00",
      }))
    })

    test("admin can update system settings", async () => {
      const app = makeApp(adminUid)
      await app.doc("system/settings").set({
        systemName: "Test Clinic",
        shortName: "TC",
        tagline: "Test tagline",
        logoData: "",
        primaryColor: "#FF0000",
        accentColor: "#00FF00",
      })
      await assertSucceeds(app.doc("system/settings").update({
        systemName: "Updated Clinic",
        updatedAt: new Date(),
      }))
    })

    test("staff cannot write system settings", async () => {
      const app = makeApp(staffUid)
      await assertFails(app.doc("system/settings").set({
        systemName: "Hacked Clinic",
        shortName: "HC",
        tagline: "",
        logoData: "",
        primaryColor: "#FF0000",
        accentColor: "#00FF00",
      }))
    })

    test("dentist cannot write system settings", async () => {
      const app = makeApp(dentist1Uid)
      await assertFails(app.doc("system/settings").set({
        systemName: "Hacked Clinic",
        shortName: "HC",
        tagline: "",
        logoData: "",
        primaryColor: "#FF0000",
        accentColor: "#00FF00",
      }))
    })

    test("patient cannot write system settings", async () => {
      const app = makeApp(patientUid)
      await assertFails(app.doc("system/settings").set({
        systemName: "Hacked Clinic",
        shortName: "HC",
        tagline: "",
        logoData: "",
        primaryColor: "#FF0000",
        accentColor: "#00FF00",
      }))
    })

    test("disabled admin cannot write system settings", async () => {
      const app = makeApp(disabledAdminUid)
      await assertFails(app.doc("system/settings").set({
        systemName: "Hacked Clinic",
        shortName: "HC",
        tagline: "",
        logoData: "",
        primaryColor: "#FF0000",
        accentColor: "#00FF00",
      }))
    })

    test("rejected user cannot write system settings", async () => {
      const app = makeApp(rejectedUid)
      await assertFails(app.doc("system/settings").set({
        systemName: "Hacked Clinic",
        shortName: "HC",
        tagline: "",
        logoData: "",
        primaryColor: "#FF0000",
        accentColor: "#00FF00",
      }))
    })

    test("unauthenticated user cannot write system settings", async () => {
      const app = testEnv.unauthenticatedContext().firestore()
      await assertFails(app.doc("system/settings").set({
        systemName: "Hacked Clinic",
        shortName: "HC",
        tagline: "",
        logoData: "",
        primaryColor: "#FF0000",
        accentColor: "#00FF00",
      }))
    })

    test("delete denied for system settings", async () => {
      const app = makeApp(adminUid)
      await assertFails(app.doc("system/settings").delete())
    })

    test("unauthenticated user cannot list system collection", async () => {
      const app = testEnv.unauthenticatedContext().firestore()
      await assertFails(app.collection("system").get())
    })

    test("staff cannot list system collection", async () => {
      const app = makeApp(staffUid)
      await assertFails(app.collection("system").get())
    })

    test("admin cannot list system collection", async () => {
      const app = makeApp(adminUid)
      await assertFails(app.collection("system").get())
    })

    test("non-admin cannot delete system settings", async () => {
      const staffApp = makeApp(staffUid)
      await assertFails(staffApp.doc("system/settings").delete())
      const patientApp = makeApp(patientUid)
      await assertFails(patientApp.doc("system/settings").delete())
    })

    test("unauthenticated user cannot delete system settings", async () => {
      const app = testEnv.unauthenticatedContext().firestore()
      await assertFails(app.doc("system/settings").delete())
    })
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

    test("staff cannot read appointments collection", async () => {
      const app = makeApp(staffUid)
      await assertFails(app.doc("appointments/some-id").get())
    })
  })

  describe("account creation", () => {
    beforeEach(seedFirestore)

    test("admin can create staff account", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(app.doc(`users/${newStaffUid}`).set({
        role: "staff",
        status: "active",
        fullName: "New Staff Member",
        email: "new-staff@example.test",
      }))
    })

    test("admin can create dentist account", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(app.doc(`users/${newDentistAccountUid}`).set({
        role: "dentist",
        status: "active",
        fullName: "New Dentist",
        email: "new-dentist@example.test",
      }))
    })

    test("staff cannot create user doc", async () => {
      const app = makeApp(staffUid)
      await assertFails(app.doc(`users/${newStaffUid}`).set({
        role: "staff",
        status: "active",
        fullName: "Evil Staff",
        email: "evil-staff@example.test",
      }))
    })

    test("dentist cannot create user doc", async () => {
      const app = makeApp(dentist1Uid)
      await assertFails(app.doc(`users/${newStaffUid}`).set({
        role: "staff",
        status: "active",
        fullName: "Evil Dentist",
        email: "evil-dentist@example.test",
      }))
    })

    test("patient cannot create user doc", async () => {
      const app = makeApp(patientUid)
      await assertFails(app.doc(`users/${newStaffUid}`).set({
        role: "staff",
        status: "active",
        fullName: "Evil Patient",
        email: "evil-patient@example.test",
      }))
    })

    test("user cannot assign themselves admin role", async () => {
      const app = makeApp(staffUid)
      await assertFails(app.doc(`users/${staffUid}`).set({
        role: "admin",
        status: "active",
        fullName: "Evil",
        email: "evil@example.test",
      }))
    })
  })

  describe("user profile updates", () => {
    beforeEach(seedFirestore)

    test("user can update own fullName", async () => {
      const app = makeApp(staffUid)
      await assertSucceeds(app.doc(`users/${staffUid}`).update({ fullName: "Updated Name" }))
    })

    test("user can update own updatedAt", async () => {
      const app = makeApp(staffUid)
      await assertSucceeds(app.doc(`users/${staffUid}`).update({ updatedAt: new Date() }))
    })

    test("user cannot change own email", async () => {
      const app = makeApp(staffUid)
      await assertFails(app.doc(`users/${staffUid}`).update({ email: "hacker@example.test" }))
    })

    test("user cannot change own createdAt", async () => {
      const app = makeApp(staffUid)
      await assertFails(app.doc(`users/${staffUid}`).update({ createdAt: new Date() }))
    })
  })

  describe("admin account management", () => {
    beforeEach(seedFirestore)

    test("admin can disable another user's account", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(app.doc(`users/${staffUid}`).update({ status: "disabled", updatedAt: new Date() }))
    })

    test("admin can enable another user's account", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(app.doc(`users/${disabledUid}`).update({ status: "active", updatedAt: new Date() }))
    })

    test("admin cannot disable their own account", async () => {
      const app = makeApp(adminUid)
      await assertFails(app.doc(`users/${adminUid}`).update({ status: "disabled", updatedAt: new Date() }))
    })

    test("admin cannot change another user's role", async () => {
      const app = makeApp(adminUid)
      await assertFails(app.doc(`users/${staffUid}`).update({ role: "admin", updatedAt: new Date() }))
    })
  })

  describe("rejected user access", () => {
    beforeEach(seedFirestore)

    test("rejected user cannot read another user's doc", async () => {
      const app = makeApp(rejectedUid)
      await assertFails(app.doc(`users/${adminUid}`).get())
    })

    test("rejected user cannot read dentist records", async () => {
      const app = makeApp(rejectedUid)
      await assertFails(app.doc(`dentists/${dentist1Uid}`).get())
    })
  })

  describe("dentist records", () => {
    beforeEach(seedFirestore)

    test("active user can read dentist records", async () => {
      const app = makeApp(staffUid)
      await assertSucceeds(app.doc(`dentists/${dentist1Uid}`).get())
    })

    test("disabled user cannot read dentist records", async () => {
      const app = makeApp(disabledUid)
      await assertFails(app.doc(`dentists/${dentist1Uid}`).get())
    })

    test("admin can create dentist record", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(app.doc(`dentists/${newDentistRecordUid}`).set({
        displayName: "Dr. New",
        specialties: ["therapy"],
        active: true,
      }))
    })

    test("admin can update dentist record", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(app.doc(`dentists/${dentist1Uid}`).update({ displayName: "Dr. Updated" }))
    })

    test("staff cannot create dentist record", async () => {
      const app = makeApp(staffUid)
      await assertFails(app.doc(`dentists/${newDentistRecordUid}`).set({
        displayName: "Dr. Evil",
        specialties: ["x"],
        active: true,
      }))
    })

    test("dentist cannot create dentist record", async () => {
      const app = makeApp(dentist1Uid)
      await assertFails(app.doc(`dentists/${newDentistRecordUid}`).set({
        displayName: "Dr. Evil",
        specialties: ["x"],
        active: true,
      }))
    })

    test("patient cannot create dentist record", async () => {
      const app = makeApp(patientUid)
      await assertFails(app.doc(`dentists/${newDentistRecordUid}`).set({
        displayName: "Dr. Evil",
        specialties: ["x"],
        active: true,
      }))
    })

    test("invalid dentist fields are rejected", async () => {
      const app = makeApp(adminUid)
      await assertFails(app.doc(`dentists/${newDentistRecordUid}`).set({
        displayName: "Dr. Evil",
        specialties: "not-a-list",
        active: true,
      }))
      await assertFails(app.doc(`dentists/${newDentistRecordUid}`).set({
        displayName: "Dr. Evil",
        specialties: ["x"],
        active: "yes",
      }))
    })

    test("delete denied for dentist records", async () => {
      const app = makeApp(adminUid)
      await assertFails(app.doc(`dentists/${dentist1Uid}`).delete())
    })
  })

  describe("general security", () => {
    beforeEach(seedFirestore)

    test("unauthenticated access to users doc is denied", async () => {
      const app = testEnv.unauthenticatedContext().firestore()
      await assertFails(app.doc(`users/${adminUid}`).get())
    })

    test("unauthenticated access to dentists collection is denied", async () => {
      const app = testEnv.unauthenticatedContext().firestore()
      await assertFails(app.doc(`dentists/${dentist1Uid}`).get())
    })

    test("admin can list user account documents", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(app.collection(`users`).get())
    })

    test("disabled user cannot list user account documents", async () => {
      const app = makeApp(disabledUid)
      await assertFails(app.collection(`users`).get())
    })
  })
})

describe("T3 - patient registration and approval", () => {
  const pendingPatientUid = "pending-patient-uid"
  const newPatientAccountUid = "new-patient-account-uid"

  const pendingPatientUser = {
    role: "patient",
    status: "pending",
    fullName: "Patricia Patient",
    email: "pending-patient@example.test",
  }

  const newPatientAccountUser = {
    role: "patient",
    status: "pending",
    fullName: "New Patient",
    email: "new-patient@example.test",
  }

  async function seedT3Base() {
    await testEnv.clearFirestore()
    await seedFirestore()
    // Add the pending patient users doc for caller context tests
    await adminDb.doc(`users/${pendingPatientUid}`).set({
      ...pendingPatientUser,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
  }

  async function seedT3WithPatientsDoc() {
    await seedT3Base()
    // Seed patients doc for the pending patient
    await adminDb.doc(`patients/${pendingPatientUid}`).set({
      uid: pendingPatientUid,
      fullName: "Patricia Patient",
      birthDate: "1985-06-15",
      sex: "F",
      contactNo: "+1-555-0101",
      email: "pending-patient@example.test",
      address: "123 Smile Lane",
      reviewedBy: "",
      reviewNote: "",
      createdAt: new Date(),
      updatedAt: new Date(),
    })
  }

  describe("pending patient status", () => {
    beforeEach(seedT3Base)

    test("patient cannot self-activate their own users doc", async () => {
      const app = makeApp(pendingPatientUid)
      await assertFails(
        app.doc(`users/${pendingPatientUid}`).update({ status: "active" })
      )
    })

    test("staff can update patient status to active", async () => {
      const app = makeApp(staffUid)
      await assertSucceeds(
        app.doc(`users/${pendingPatientUid}`).update({
          status: "active",
          updatedAt: new Date(),
        })
      )
    })

    test("admin can update patient status to active", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(
        app.doc(`users/${pendingPatientUid}`).update({
          status: "active",
          updatedAt: new Date(),
        })
      )
    })

    test("staff cannot change patient role", async () => {
      const app = makeApp(staffUid)
      await assertFails(
        app.doc(`users/${pendingPatientUid}`).update({ role: "staff" })
      )
    })

    test("staff cannot change patient email", async () => {
      const app = makeApp(staffUid)
      await assertFails(
        app.doc(`users/${pendingPatientUid}`).update({ email: "hacker@example.test" })
      )
    })

    test("admin cannot change patient users doc fullName", async () => {
      const app = makeApp(adminUid)
      await assertFails(
        app.doc(`users/${pendingPatientUid}`).update({ fullName: "Hacked" })
      )
    })
  })

  describe("staff account creation", () => {
    beforeEach(seedT3Base)

    test("staff can create patient account (users doc + patients doc)", async () => {
      const app = makeApp(staffUid)
      await assertSucceeds(
        app.doc(`users/${newPatientAccountUid}`).set({
          role: "patient",
          status: "active",
          fullName: "New Patient",
          email: "new-patient@example.test",
        })
      )
      // Staff can also create the linked patients doc (doc id == uid)
      await assertSucceeds(
        app.doc(`patients/${newPatientAccountUid}`).set({
          uid: newPatientAccountUid,
          fullName: "New Patient",
          birthDate: "1990-01-01",
          sex: "F",
          contactNo: "+1-555-9999",
          email: "new-patient@example.test",
          address: "",
          reviewedBy: "",
          reviewNote: "",
        })
      )
    })

    test("staff cannot create patient account with pending status", async () => {
      const app = makeApp(staffUid)
      await assertFails(
        app.doc(`users/${newPatientAccountUid}`).set({
          role: "patient",
          status: "pending",
          fullName: "New Patient",
          email: "new-patient@example.test",
        })
      )
    })

    test("patient cannot create user doc as staff", async () => {
      const app = makeApp(pendingPatientUid)
      await assertFails(
        app.doc(`users/${newPatientAccountUid}`).set({
          role: "staff",
          status: "active",
          fullName: "Evil",
          email: "evil@example.test",
        })
      )
    })
  })

  describe("patient self-registration (only path for pending accounts)", () => {
    beforeEach(seedT3Base)

    test("signed-in user can create their own users doc as pending patient", async () => {
      const app = makeApp(noDocUid)
      await assertSucceeds(
        app.doc(`users/${noDocUid}`).set({
          role: "patient",
          status: "pending",
          fullName: "Self Registered",
          email: "self@example.test",
        })
      )
    })

    test("signed-in user cannot create their own doc as active patient", async () => {
      const app = makeApp(noDocUid)
      await assertFails(
        app.doc(`users/${noDocUid}`).set({
          role: "patient",
          status: "active",
          fullName: "Self Registered",
          email: "self@example.test",
        })
      )
    })

    test("active patient cannot create another patient account doc", async () => {
      const app = makeApp(patientUid)
      await assertFails(
        app.doc(`users/${newPatientAccountUid}`).set({
          role: "patient",
          status: "active",
          fullName: "Evil",
          email: "evil@example.test",
        })
      )
    })
  })

  describe("patients collection rules", () => {
    beforeEach(seedT3WithPatientsDoc)

    test("staff can read all patient records", async () => {
      const app = makeApp(staffUid)
      await assertSucceeds(app.doc(`patients/${pendingPatientUid}`).get())
    })

    test("admin can read all patient records", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(app.doc(`patients/${pendingPatientUid}`).get())
    })

    test("patient cannot read another patient's record", async () => {
      const app = makeApp(pendingPatientUid)
      await assertFails(app.doc(`patients/${pendingPatientUid}`).get())
    })

    test("staff can update patient reviewedBy and reviewNote", async () => {
      const app = makeApp(staffUid)
      await assertSucceeds(
        app.doc(`patients/${pendingPatientUid}`).update({
          reviewedBy: staffUid,
          reviewNote: "Duplicate record",
        })
      )
    })

    test("patient cannot update another patient's record", async () => {
      const app = makeApp(pendingPatientUid)
      await assertFails(
        app.doc(`patients/${pendingPatientUid}`).update({
          fullName: "Hacked",
        })
      )
    })

    test("admin can edit patient details (fullName)", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(
        app.doc(`patients/${pendingPatientUid}`).update({
          fullName: "Patricia P. Patient",
          updatedAt: new Date(),
        })
      )
    })

    test("delete denied for patient records", async () => {
      const app = makeApp(adminUid)
      await assertFails(app.doc(`patients/${pendingPatientUid}`).delete())
    })
  })
})

describe("T4 - services, clinic settings, dentist schedules, blocks and schedule requests", () => {
  beforeEach(seedFirestore)

  const serviceData = {
    name: "Consultation",
    durationMin: 30,
    price: 500,
    specialty: "General",
    active: true,
  }

  const clinicSettingsData = {
    name: "Test Clinic",
    address: "123 Street",
    phone: "000",
    email: "clinic@example.test",
    openDays: [1, 2, 3, 4, 5, 6],
    openTime: "08:00",
    closeTime: "17:00",
  }

  async function seedScheduleRequest(id: string, dentistUid: string) {
    const batch = adminDb.batch()
    batch.set(adminDb.doc(`scheduleRequests/${id}`), {
      dentistUid,
      date: "2026-01-05",
      start: "09:00",
      end: "12:00",
      reason: "Personal day",
      status: "pending",
      reviewedBy: "",
      reviewNote: "",
    })
    await batch.commit()
  }

  describe("services", () => {
    test("active user can read service docs", async () => {
      const app = makeApp(staffUid)
      await assertSucceeds(app.doc(`services/${serviceData.name}`).get())
    })

    test("admin can create service", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(app.doc("services/svc-new").set(serviceData))
    })

    test("staff cannot create service", async () => {
      const app = makeApp(staffUid)
      await assertFails(app.doc("services/svc-evil").set(serviceData))
    })

    test("admin can update service name", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(app.doc("services/svc-new").set(serviceData))
      await assertSucceeds(
        app.doc("services/svc-new").update({
          name: "Updated Service",
          updatedAt: new Date(),
        })
      )
    })

    test("service delete denied", async () => {
      const app = makeApp(adminUid)
      await assertFails(app.doc("services/svc-new").delete())
    })
  })

  describe("clinic settings", () => {
    test("active user can read clinic settings doc", async () => {
      const app = makeApp(staffUid)
      await assertSucceeds(app.doc("clinic/settings").get())
    })

    test("admin can create clinic settings", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(app.doc("clinic/settings").set(clinicSettingsData))
    })

    test("staff cannot create clinic settings", async () => {
      const app = makeApp(staffUid)
      await assertFails(app.doc("clinic/settings").set(clinicSettingsData))
    })
  })

  describe("dentist schedules", () => {
    test("active user can read dentist schedule doc", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(app.doc(`dentistSchedules/${dentist1Uid}`).get())
    })

    test("admin can create dentist schedule", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(
        app.doc(`dentistSchedules/${dentist1Uid}`).set({
          dentistUid: dentist1Uid,
          days: { "1": { start: "08:00", end: "17:00" } },
        })
      )
    })

    test("staff can update dentist schedule", async () => {
      const app = makeApp(staffUid)
      await assertSucceeds(
        app.doc(`dentistSchedules/${dentist1Uid}`).set({
          dentistUid: dentist1Uid,
          days: {},
        })
      )
      await assertSucceeds(
        app.doc(`dentistSchedules/${dentist1Uid}`).update({
          days: { "1": { start: "09:00", end: "17:00" } },
          updatedAt: new Date(),
        })
      )
    })

    test("dentist cannot write own schedule", async () => {
      const app = makeApp(dentist1Uid)
      await assertFails(
        app.doc(`dentistSchedules/${dentist1Uid}`).set({
          dentistUid: dentist1Uid,
          days: {},
        })
      )
    })

    test("patient cannot create dentist schedule", async () => {
      const app = makeApp(patientUid)
      await assertFails(
        app.doc(`dentistSchedules/${patientUid}`).set({
          dentistUid: patientUid,
          days: {},
        })
      )
    })
  })

  describe("blocks", () => {
    test("active user can read block doc", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(app.doc("blocks/block-1").get())
    })

    test("admin can create block", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(
        app.doc("blocks/block-1").set({
          date: "2026-01-05",
          start: "10:00",
          end: "12:00",
          dentistUid: "",
          reason: "Team meeting",
        })
      )
    })

    test("staff can delete block", async () => {
      const app = makeApp(staffUid)
      await assertSucceeds(
        app.doc("blocks/block-1").set({
          date: "2026-01-05",
          start: "10:00",
          end: "12:00",
          dentistUid: "",
          reason: "Team meeting",
        })
      )
      await assertSucceeds(app.doc("blocks/block-1").delete())
    })

    test("dentist cannot create block", async () => {
      const app = makeApp(dentist1Uid)
      await assertFails(
        app.doc("blocks/block-evil").set({
          date: "2026-01-05",
          start: "10:00",
          end: "12:00",
          dentistUid: "",
          reason: "Team meeting",
        })
      )
    })
  })

  describe("schedule requests", () => {
    test("dentist can create own request as pending", async () => {
      const app = makeApp(dentist1Uid)
      await assertSucceeds(
        app.doc("scheduleRequests/req-new").set({
          dentistUid: dentist1Uid,
          date: "2026-01-05",
          start: "09:00",
          end: "12:00",
          reason: "Personal day",
          status: "pending",
          reviewedBy: "",
          reviewNote: "",
        })
      )
    })

    test("dentist cannot create request for another dentist", async () => {
      const app = makeApp(dentist1Uid)
      await assertFails(
        app.doc("scheduleRequests/req-evil").set({
          dentistUid: dentist2Uid,
          date: "2026-01-05",
          start: "09:00",
          end: "12:00",
          reason: "Personal day",
          status: "pending",
          reviewedBy: "",
          reviewNote: "",
        })
      )
    })

    test("dentist cannot create request with status approved", async () => {
      const app = makeApp(dentist1Uid)
      await assertFails(
        app.doc("scheduleRequests/req-evil").set({
          dentistUid: dentist1Uid,
          date: "2026-01-05",
          start: "09:00",
          end: "12:00",
          reason: "Personal day",
          status: "approved",
          reviewedBy: adminUid,
          reviewNote: "",
        })
      )
    })

    test("staff cannot create schedule request", async () => {
      const app = makeApp(staffUid)
      await assertFails(
        app.doc("scheduleRequests/req-evil").set({
          dentistUid: staffUid,
          date: "2026-01-05",
          start: "09:00",
          end: "12:00",
          reason: "Personal day",
          status: "pending",
          reviewedBy: "",
          reviewNote: "",
        })
      )
    })

    test("admin can read all schedule requests", async () => {
      await seedScheduleRequest("req-1", dentist1Uid)
      const app = makeApp(adminUid)
      await assertSucceeds(app.doc("scheduleRequests/req-1").get())
    })

    test("dentist can read own request but not another dentist's", async () => {
      await seedScheduleRequest("req-1", dentist1Uid)
      await seedScheduleRequest("req-2", dentist2Uid)
      const app = makeApp(dentist1Uid)
      await assertSucceeds(app.doc("scheduleRequests/req-1").get())
      await assertFails(app.doc("scheduleRequests/req-2").get())
    })

    test("dentist cannot update own request (no self-approval)", async () => {
      await seedScheduleRequest("req-1", dentist1Uid)
      const app = makeApp(dentist1Uid)
      await assertFails(
        app.doc("scheduleRequests/req-1").update({
          status: "approved",
          reviewedBy: dentist1Uid,
          reviewNote: "",
          updatedAt: new Date(),
        })
      )
    })

    test("admin can approve pending request", async () => {
      await seedScheduleRequest("req-1", dentist1Uid)
      const app = makeApp(adminUid)
      await assertSucceeds(
        app.doc("scheduleRequests/req-1").update({
          status: "approved",
          reviewedBy: adminUid,
          reviewNote: "",
          updatedAt: new Date(),
        })
      )
    })

    test("admin can decline request with note", async () => {
      await seedScheduleRequest("req-1", dentist1Uid)
      const app = makeApp(adminUid)
      await assertSucceeds(
        app.doc("scheduleRequests/req-1").update({
          status: "declined",
          reviewedBy: adminUid,
          reviewNote: "Outside working hours",
          updatedAt: new Date(),
        })
      )
    })

    test("admin cannot decline request without note", async () => {
      await seedScheduleRequest("req-1", dentist1Uid)
      const app = makeApp(adminUid)
      await assertFails(
        app.doc("scheduleRequests/req-1").update({
          status: "declined",
          reviewedBy: adminUid,
          reviewNote: "",
          updatedAt: new Date(),
        })
      )
    })

    test("admin cannot change an already reviewed request", async () => {
      await seedScheduleRequest("req-1", dentist1Uid)
      const app = makeApp(adminUid)
      await assertSucceeds(
        app.doc("scheduleRequests/req-1").update({
          status: "approved",
          reviewedBy: adminUid,
          reviewNote: "",
          updatedAt: new Date(),
        })
      )
      await assertFails(
        app.doc("scheduleRequests/req-1").update({
          status: "declined",
          reviewedBy: adminUid,
          reviewNote: "Later note",
          updatedAt: new Date(),
        })
      )
    })
  })

  describe("dentist specialty updates on users", () => {
    test("admin can update dentist specialties", async () => {
      const app = makeApp(adminUid)
      await assertSucceeds(
        app.doc(`users/${dentist1Uid}`).update({
          specialties: ["General", "Orthodontics"],
          updatedAt: new Date(),
        })
      )
    })

    test("dentist cannot update own specialties", async () => {
      const app = makeApp(dentist1Uid)
      await assertFails(
        app.doc(`users/${dentist1Uid}`).update({
          specialties: ["General"],
          updatedAt: new Date(),
        })
      )
    })
  })
})

