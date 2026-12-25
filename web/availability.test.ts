/**
 * Unit tests for the T5.1 `getSlots()` and T5.2 `recommendDentists()` pure
 * functions using Node's built-in test runner (`node:test`).
 *
 * Run (from web/):
 *   node --experimental-strip-types --test availability.test.ts
 *
 * These functions are pure: no Firestore calls, no side effects, no input
 * mutation. All fixtures are constructed locally and validated against the
 * slot reason precedence documented in the T5 availability task card.
 */
import assert from "node:assert"
import { describe, test } from "node:test"
import { getSlots, recommendDentists } from "./src/features/appointments/availability.ts"
import type { ClinicSettings } from "./src/features/clinic-settings/types"
import type { Block, DentistSchedule } from "./src/features/schedules/types"
import type { DentistOption } from "./src/features/schedules/types"

// ---------------------------------------------------------------------------
// Shared fixtures
// ---------------------------------------------------------------------------

const NOW_DATE = "2026-03-05" // Thursday (dow 4)
const NOW_TIME = "08:00"

const CLINIC: ClinicSettings = {
  openTime: "08:00",
  closeTime: "17:00",
  openDays: [1, 2, 3, 4, 5],
}

const DENTIST_UID = "dentist-1"
const OTHER_DENTIST_UID = "dentist-2"

const SCHEDULE: DentistSchedule = {
  dentistUid: DENTIST_UID,
  days: {
    "4": { start: "09:00", end: "17:00" },
  },
}

const NOW = { date: NOW_DATE, time: NOW_TIME }

function block(date: string, start: string, end: string, dentistUid = ""): Block {
  return { id: `${date}-${start}`, date, start, end, dentistUid, reason: "test" }
}

function input(overrides: Partial<Parameters<typeof getSlots>[3]> = {}): Parameters<typeof getSlots>[3] {
  return {
    clinic: CLINIC,
    schedule: SCHEDULE,
    blocks: [],
    takenSlotTimes: [],
    now: NOW,
    ...overrides,
  }
}

// ---------------------------------------------------------------------------
// A. getSlots()
// ---------------------------------------------------------------------------

describe("getSlots", () => {
  describe("normal operating day", () => {
    test("returns all candidate slots on a normal day", () => {
      const slots = getSlots(NOW_DATE, DENTIST_UID, 30, input())
      // Clinic 08:00-17:00, 30-min step → 18 candidate slots (08:00 through 16:30)
      assert.strictEqual(slots.length, 18)
      // 08:00-08:30 is before dentist's 09:00 start → off-duty
      const first = slots[0]
      assert.strictEqual(first.time, "08:00")
      assert.strictEqual(first.available, false)
      assert.strictEqual(first.reason, "off-duty")
      // 09:00 is bookable (duration 30)
      const second = slots[2]
      assert.strictEqual(second.time, "09:00")
      assert.strictEqual(second.available, true)
      assert.strictEqual(second.reason, null)
      // Last candidate 16:30 + 30 min = 17:00 = clinic close → allowed
      const last = slots[slots.length - 1]
      assert.strictEqual(last.time, "16:30")
      assert.strictEqual(last.available, true)
      assert.strictEqual(last.reason, null)
    })
  })

  describe("closed clinic day", () => {
    test("marks all slots as closed when day is not in openDays", () => {
      const sunday = "2026-03-08" // dow 0 (Sunday), not in [1,2,3,4,5]
      const slots = getSlots(sunday, DENTIST_UID, 30, input())
      assert.strictEqual(slots.length > 0, true)
      for (const slot of slots) {
        assert.strictEqual(slot.available, false)
        assert.strictEqual(slot.reason, "closed")
      }
    })
  })

  describe("dentist not scheduled", () => {
    test("marks all slots as off-duty when dentist has no schedule for the day", () => {
      const wednesdaySchedule: DentistSchedule = {
        ...SCHEDULE,
        days: { "3": { start: "09:00", end: "17:00" } },
      }
      const slots = getSlots(NOW_DATE, DENTIST_UID, 30, input({ schedule: wednesdaySchedule }))
      assert.strictEqual(slots.length > 0, true)
      for (const slot of slots) {
        assert.strictEqual(slot.available, false)
        assert.strictEqual(slot.reason, "off-duty")
      }
    })

    test("marks all slots as off-duty when schedule is null", () => {
      const slots = getSlots(NOW_DATE, DENTIST_UID, 30, input({ schedule: null }))
      assert.strictEqual(slots.length > 0, true)
      for (const slot of slots) {
        assert.strictEqual(slot.available, false)
        assert.strictEqual(slot.reason, "off-duty")
      }
    })
  })

  describe("blocks", () => {
    test("whole-clinic block marks overlapping candidates as blocked", () => {
      const blocks = [block(NOW_DATE, "09:00", "10:00")]
      const slots = getSlots(NOW_DATE, DENTIST_UID, 30, input({ blocks }))
      const atNine = slots.find((s) => s.time === "09:00")
      assert.ok(atNine)
      assert.strictEqual(atNine!.available, false)
      assert.strictEqual(atNine!.reason, "blocked")
      const atTen = slots.find((s) => s.time === "10:00")
      assert.ok(atTen)
      assert.strictEqual(atTen!.available, true)
      assert.strictEqual(atTen!.reason, null)
    })

test("dentist-specific block only affects that dentist", () => {
      const blocks = [block(NOW_DATE, "09:00", "10:00", DENTIST_UID)]
      const mine = getSlots(NOW_DATE, DENTIST_UID, 30, input({ blocks }))
      const mineAtNine = mine.find((s) => s.time === "09:00")
      assert.ok(mineAtNine)
      assert.strictEqual(mineAtNine!.available, false)
      assert.strictEqual(mineAtNine!.reason, "blocked")
      const other = getSlots(NOW_DATE, OTHER_DENTIST_UID, 30, input({ blocks }))
      const otherAtNine = other.find((s) => s.time === "09:00")
      // Other dentist has no block for this candidate; schedule covers 09:00-17:00 → available.
      assert.ok(otherAtNine)
      assert.strictEqual(otherAtNine!.available, true)
      assert.strictEqual(otherAtNine!.reason, null)
    })

    test("block overlaps beginning of longer service", () => {
      // Service at 10:00 for 60 min spans 10:00-11:00. Block 09:30-10:30 overlaps segment [10:00,10:30).
      const blocks = [block(NOW_DATE, "09:30", "10:30")]
      const slots = getSlots(NOW_DATE, DENTIST_UID, 60, input({ blocks }))
      const atTen = slots.find((s) => s.time === "10:00")
      assert.ok(atTen)
      assert.strictEqual(atTen!.available, false)
      assert.strictEqual(atTen!.reason, "blocked")
      const atEleven = slots.find((s) => s.time === "11:00")
      assert.ok(atEleven)
      assert.strictEqual(atEleven!.available, true)
      assert.strictEqual(atEleven!.reason, null)
    })

    test("block overlaps middle of longer service", () => {
      // Service at 09:00 for 90 min spans 09:00-10:30. Block 09:30-10:00 overlaps segment [09:30,10:00).
      const blocks = [block(NOW_DATE, "09:30", "10:00")]
      const slots = getSlots(NOW_DATE, DENTIST_UID, 90, input({ blocks }))
      const atNine = slots.find((s) => s.time === "09:00")
      assert.ok(atNine)
      assert.strictEqual(atNine!.available, false)
      assert.strictEqual(atNine!.reason, "blocked")
      const atTenThirty = slots.find((s) => s.time === "10:30")
      assert.ok(atTenThirty)
      assert.strictEqual(atTenThirty!.available, true)
      assert.strictEqual(atTenThirty!.reason, null)
    })

    test("block boundary touching candidate start does not block", () => {
      // Block 08:00-09:00 ends exactly at service start 09:00 → no overlap.
      const blocks = [block(NOW_DATE, "08:00", "09:00")]
      const slots = getSlots(NOW_DATE, DENTIST_UID, 30, input({ blocks }))
      const atNine = slots.find((s) => s.time === "09:00")
      assert.ok(atNine)
      assert.strictEqual(atNine!.available, true)
      assert.strictEqual(atNine!.reason, null)
    })

    test("block boundary touching candidate end does not block", () => {
      // Service 09:00-09:30. Block 09:30-10:00 starts exactly at service end → no overlap.
      const blocks = [block(NOW_DATE, "09:30", "10:00")]
      const slots = getSlots(NOW_DATE, DENTIST_UID, 30, input({ blocks }))
      const atNine = slots.find((s) => s.time === "09:00")
      assert.ok(atNine)
      assert.strictEqual(atNine!.available, true)
      assert.strictEqual(atNine!.reason, null)
    })
  })

  describe("taken slots", () => {
    test("taken slot in first segment blocks availability", () => {
      const slots = getSlots(NOW_DATE, DENTIST_UID, 30, input({ takenSlotTimes: ["09:00"] }))
      const atNine = slots.find((s) => s.time === "09:00")
      assert.ok(atNine)
      assert.strictEqual(atNine!.available, false)
      assert.strictEqual(atNine!.reason, "taken")
      const atNineThirty = slots.find((s) => s.time === "09:30")
      assert.ok(atNineThirty)
      assert.strictEqual(atNineThirty!.available, true)
      assert.strictEqual(atNineThirty!.reason, null)
    })

    test("taken slot in a later segment of a longer service blocks availability", () => {
      // 60-min service at 09:00 spans 09:00-10:00; segment 09:30 is taken.
      const slots = getSlots(NOW_DATE, DENTIST_UID, 60, input({ takenSlotTimes: ["09:30"] }))
      const atNine = slots.find((s) => s.time === "09:00")
      assert.ok(atNine)
      assert.strictEqual(atNine!.available, false)
      assert.strictEqual(atNine!.reason, "taken")
      // 10:00 start only needs 10:00 and 10:30; 09:30 is irrelevant.
      const atTen = slots.find((s) => s.time === "10:00")
      assert.ok(atTen)
      assert.strictEqual(atTen!.available, true)
      assert.strictEqual(atTen!.reason, null)
    })

    test("whole day booked → every candidate slot is unavailable with reason 'taken'", () => {
      // Dentist covers the full clinic window; every candidate 08:00-16:30 is taken.
      const fullSchedule: DentistSchedule = {
        ...SCHEDULE,
        days: { "4": { start: "08:00", end: "17:00" } },
      }
      const slots = getSlots(NOW_DATE, DENTIST_UID, 30, input({ schedule: fullSchedule }))
      const allTimes = slots.map((s) => s.time)
      const booked = getSlots(NOW_DATE, DENTIST_UID, 30, input({ schedule: fullSchedule, takenSlotTimes: allTimes }))
      assert.ok(booked.length > 0)
      for (const s of booked) {
        assert.strictEqual(s.available, false)
        assert.strictEqual(s.reason, "taken")
      }
    })
  })

  describe("service duration boundaries", () => {
    test("service ending exactly at clinic close is allowed", () => {
      // 16:00 + 60 = 17:00 = close → allowed.
      const slots = getSlots(NOW_DATE, DENTIST_UID, 60, input())
      const atFour = slots.find((s) => s.time === "16:00")
      assert.ok(atFour)
      assert.strictEqual(atFour!.available, true)
      assert.strictEqual(atFour!.reason, null)
      // 16:30 + 60 = 17:30 > 17:00 → closed.
      const atFourThirty = slots.find((s) => s.time === "16:30")
      assert.ok(atFourThirty)
      assert.strictEqual(atFourThirty!.available, false)
      assert.strictEqual(atFourThirty!.reason, "closed")
    })

    test("service ending exactly at dentist end is allowed (dentist end < clinic close)", () => {
      // Dentist works 09:00-16:00; clinic closes at 17:00.
      // 15:30 + 90 = 17:00 > dentist end (16:00) → off-duty.
      // 15:00 + 60 = 16:00 = dentist end → allowed.
      const earlyDentistSchedule: DentistSchedule = {
        ...SCHEDULE,
        days: { "4": { start: "09:00", end: "16:00" } },
      }
      const slots = getSlots(NOW_DATE, DENTIST_UID, 60, input({ schedule: earlyDentistSchedule }))
      const atThree = slots.find((s) => s.time === "15:00")
      assert.ok(atThree)
      assert.strictEqual(atThree!.available, true)
      assert.strictEqual(atThree!.reason, null)
      const atThreeThirty = slots.find((s) => s.time === "15:30")
      assert.ok(atThreeThirty)
      assert.strictEqual(atThreeThirty!.available, false)
      assert.strictEqual(atThreeThirty!.reason, "off-duty")
    })

    test("service that would exceed dentist end is off-duty", () => {
      // Dentist ends at 16:00; a 60-min service at 15:30 would end at 16:30 > 16:00.
      const earlyDentistSchedule: DentistSchedule = {
        ...SCHEDULE,
        days: { "4": { start: "09:00", end: "16:00" } },
      }
      const slots = getSlots(NOW_DATE, DENTIST_UID, 60, input({ schedule: earlyDentistSchedule }))
      const atThreeThirty = slots.find((s) => s.time === "15:30")
      assert.ok(atThreeThirty)
      assert.strictEqual(atThreeThirty!.available, false)
      assert.strictEqual(atThreeThirty!.reason, "off-duty")
    })

    test("service duration longer than the clinic window makes every candidate unavailable with reason 'closed'", () => {
      // Clinic window 08:00-17:00 = 540 min; a 600-min service cannot fit anywhere.
      const fullSchedule: DentistSchedule = {
        ...SCHEDULE,
        days: { "4": { start: "08:00", end: "17:00" } },
      }
      const slots = getSlots(NOW_DATE, DENTIST_UID, 600, input({ schedule: fullSchedule }))
      assert.ok(slots.length > 0)
      for (const s of slots) {
        assert.strictEqual(s.available, false)
        assert.strictEqual(s.reason, "closed")
      }
    })
  })

  describe("past screening", () => {
    test("past date marks all slots as past", () => {
      const slots = getSlots("2026-03-04", DENTIST_UID, 30, input()) // Wednesday, before NOW_DATE
      assert.strictEqual(slots.length > 0, true)
      for (const slot of slots) {
        assert.strictEqual(slot.available, false)
        assert.strictEqual(slot.reason, "past")
      }
    })

    test("earlier time on the current date is past", () => {
      const nowLater = { date: NOW_DATE, time: "10:00" }
      const slots = getSlots(NOW_DATE, DENTIST_UID, 30, input({ now: nowLater }))
      const atNine = slots.find((s) => s.time === "09:00")
      assert.ok(atNine)
      assert.strictEqual(atNine!.available, false)
      assert.strictEqual(atNine!.reason, "past")
      const atTen = slots.find((s) => s.time === "10:00")
      assert.ok(atTen)
      assert.strictEqual(atTen!.available, true)
      assert.strictEqual(atTen!.reason, null)
    })

    test("candidate starting exactly at now is bookable", () => {
      const nowAtNine = { date: NOW_DATE, time: "09:00" }
      const slots = getSlots(NOW_DATE, DENTIST_UID, 30, input({ now: nowAtNine }))
      const atNine = slots.find((s) => s.time === "09:00")
      assert.ok(atNine)
      assert.strictEqual(atNine!.available, true)
      assert.strictEqual(atNine!.reason, null)
    })
  })

  describe("non-aligned clinic hours", () => {
    test("clinic opening at 08:15 produces slots at quarter-hour offsets", () => {
      const clinic: ClinicSettings = { ...CLINIC, openTime: "08:15" }
      const schedule: DentistSchedule = {
        dentistUid: DENTIST_UID,
        days: { "4": { start: "08:15", end: "17:00" } },
      }
      const slots = getSlots(NOW_DATE, DENTIST_UID, 30, input({ clinic, schedule }))
      const first = slots[0]
      assert.ok(first)
      assert.strictEqual(first!.time, "08:15")
      // Steps stay at 30-min from open: 08:15, 08:45, 09:15...
      const second = slots[1]
      assert.ok(second)
      assert.strictEqual(second!.time, "08:45")
    })
  })

  describe("degenerate inputs", () => {
    test("zero duration returns empty result", () => {
      const slots = getSlots(NOW_DATE, DENTIST_UID, 0, input())
      assert.strictEqual(slots.length, 0)
    })

    test("negative duration returns empty result", () => {
      const slots = getSlots(NOW_DATE, DENTIST_UID, -30, input())
      assert.strictEqual(slots.length, 0)
    })

    test("clinic closeTime before or equal to openTime returns no slots", () => {
      const clinic: ClinicSettings = {
        ...CLINIC,
        openTime: "17:00",
        closeTime: "08:00",
      }
      const slots = getSlots(NOW_DATE, DENTIST_UID, 30, input({ clinic }))
      assert.strictEqual(slots.length, 0)
    })
  })

  describe("purity", () => {
    test("does not mutate input objects and arrays", () => {
      const clinic: ClinicSettings = {
        openTime: "08:00",
        closeTime: "17:00",
        openDays: [1, 2, 3, 4, 5],
      }
      const clinicSnapshot = JSON.stringify(clinic)
      const schedule: DentistSchedule = {
        dentistUid: DENTIST_UID,
        days: { "4": { start: "09:00", end: "17:00" } },
      }
      const scheduleSnapshot = JSON.stringify(schedule)
      const blocks: Block[] = [block(NOW_DATE, "09:00", "10:00")]
      const blocksSnapshot = JSON.stringify(blocks)
      const takenSlotTimes = ["09:00"]
      const takenSnapshot = JSON.stringify(takenSlotTimes)
      const now = { ...NOW }

      getSlots(NOW_DATE, DENTIST_UID, 60, { clinic, schedule, blocks, takenSlotTimes, now })

      assert.strictEqual(JSON.stringify(clinic), clinicSnapshot)
      assert.strictEqual(JSON.stringify(schedule), scheduleSnapshot)
      assert.strictEqual(JSON.stringify(blocks), blocksSnapshot)
      assert.strictEqual(JSON.stringify(takenSlotTimes), takenSnapshot)
      assert.strictEqual(now.date, NOW.date)
      assert.strictEqual(now.time, NOW.time)
    })
  })

  describe("reason precedence", () => {
    test("closed day wins over other reasons even in the past", () => {
      const pastSunday = "2026-03-01" // dow 0 (Sunday), closed AND past
      const slots = getSlots(pastSunday, DENTIST_UID, 30, input())
      assert.strictEqual(slots.length > 0, true)
      for (const slot of slots) {
        assert.strictEqual(slot.reason, "closed", `expected closed, got ${slot.reason}`)
      }
    })

    test("past beats off-duty and block/taken on the current date", () => {
      const nowAtNine = { date: NOW_DATE, time: "09:00" }
      const blocks = [block(NOW_DATE, "08:00", "08:30")]
      const taken = ["08:00"]
      const slots = getSlots(NOW_DATE, DENTIST_UID, 30, input({ now: nowAtNine, blocks, takenSlotTimes: taken }))
      const atEight = slots.find((s) => s.time === "08:00")
      assert.ok(atEight)
      assert.strictEqual(atEight!.reason, "past", `expected past, got ${atEight?.reason}`)
    })

    test("block is reported before taken when both collide", () => {
      const blocks = [block(NOW_DATE, "09:00", "09:30")]
      const taken = ["09:00"]
      const slots = getSlots(NOW_DATE, DENTIST_UID, 30, input({ blocks, takenSlotTimes: taken }))
      const atNine = slots.find((s) => s.time === "09:00")
      assert.ok(atNine)
      assert.strictEqual(atNine!.reason, "blocked", `expected blocked, got ${atNine?.reason}`)
    })
  })
})

// ---------------------------------------------------------------------------
// B. recommendDentists()
// ---------------------------------------------------------------------------

describe("recommendDentists", () => {
  const service = { specialty: "General" } as const
  const orthoService = { specialty: "Orthodontics" } as const

  function dentist(uid: string, specialties: string[]): DentistOption {
    return { uid, displayName: `Dr ${uid}`, specialties }
  }

  test("matching specialty appears before non-matching dentists", () => {
    const dentists = [
      dentist("a", ["Orthodontics"]),
      dentist("b", ["General"]),
      dentist("c", ["Pediatric"]),
      dentist("d", ["General", "Surgery"]),
    ]
    const ordered = recommendDentists(service, dentists)
    const uids = ordered.map((d) => d.uid)
    assert.deepStrictEqual(uids, ["b", "d", "a", "c"])
  })

  test("original order is preserved among matching dentists", () => {
    const dentists = [
      dentist("x", ["General"]),
      dentist("y", ["General"]),
      dentist("z", ["General"]),
      dentist("w", ["Surgery"]),
    ]
    const ordered = recommendDentists(service, dentists)
    const uids = ordered.map((d) => d.uid)
    assert.deepStrictEqual(uids, ["x", "y", "z", "w"])
  })

  test("original order is preserved among non-matching dentists", () => {
    const dentists = [
      dentist("a", ["Surgery"]),
      dentist("b", ["General"]),
      dentist("c", ["Pediatric"]),
      dentist("d", ["Orthodontics"]),
    ]
    const ordered = recommendDentists(service, dentists)
    const uids = ordered.map((d) => d.uid)
    assert.deepStrictEqual(uids, ["b", "a", "c", "d"])
  })

  test("all dentists are included, including non-matching", () => {
    const dentists = [
      dentist("a", ["Surgery"]),
      dentist("b", ["Orthodontics"]),
      dentist("c", ["Pediatric"]),
    ]
    const ordered = recommendDentists(orthoService, dentists)
    assert.strictEqual(ordered.length, dentists.length)
    for (const d of dentists) {
      assert(ordered.includes(d), `missing dentist ${d.uid}`)
    }
  })

  test("empty dentist list returns empty array", () => {
    const ordered = recommendDentists(service, [])
    assert.deepStrictEqual(ordered, [])
  })

  test("no matching dentist returns all in original order", () => {
    const dentists = [
      dentist("a", ["Orthodontics"]),
      dentist("b", ["Pediatric"]),
      dentist("c", ["General"]),
    ]
    const ordered = recommendDentists({ specialty: "Surgery" }, dentists)
    // None match "Surgery"; all go to others, preserving input order.
    assert.deepStrictEqual(ordered, dentists)
  })

  test("dentist with multiple specialties matches any one", () => {
    const multi = dentist("multi", ["Orthodontics", "General", "Surgery"])
    const single = dentist("single", ["General"])
    const ordered = recommendDentists(service, [multi, single])
    const uids = ordered.map((d) => d.uid)
    assert.deepStrictEqual(uids, ["multi", "single"])
  })

  test("input array and dentist objects are not mutated", () => {
    const dentists = [
      dentist("a", ["Orthodontics"]),
      dentist("b", ["General"]),
      dentist("c", ["Surgery"]),
    ]
    const snapshot = JSON.stringify(dentists)
    recommendDentists(service, dentists)
    assert.strictEqual(JSON.stringify(dentists), snapshot)
  })

  test("returned array is a new array instance", () => {
    const dentists = [dentist("a", ["General"]), dentist("b", ["Surgery"])]
    const ordered = recommendDentists(service, dentists)
    assert.notStrictEqual(ordered, dentists)
    assert.deepStrictEqual(ordered, [dentists[0], dentists[1]])
  })
})
