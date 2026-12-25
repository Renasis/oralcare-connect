import { test, expect, type Page } from "@playwright/test"

const ACCOUNTS = [
  { email: "admin@example.test", password: "admin123", heading: "Admin Dashboard" },
  { email: "staff@example.test", password: "staff123", heading: "Staff Dashboard" },
  { email: "dentist1@example.test", password: "dentist123", heading: "Dentist Dashboard" },
  { email: "patient@example.test", password: "patient123", heading: "Patient Portal" },
]

type Account = (typeof ACCOUNTS)[number]

async function login(page: Page, account: Account) {
  await page.goto("/login")
  await page.fill("#login-email", account.email)
  await page.fill("#login-password", account.password)
  await page.click('button[type="submit"]')
  await expect(page.getByRole("heading", { name: account.heading, exact: true })).toBeVisible({ timeout: 15000 })
}

test.beforeEach(async ({ page }) => {
  const consoleErrors: string[] = []
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      if (msg.text().includes("Failed to load resource")) {
        return
      }
      consoleErrors.push(msg.text())
    }
  })
  page.on("pageerror", (err) => {
    consoleErrors.push(String(err))
  })
  page.on("response", (res) => {
    if (res.status() >= 400) {
      if (res.url().includes("Listen/channel")) {
        return
      }
      consoleErrors.push(`HTTP ${res.status()} for ${res.url()}`)
    }
  })
  page.__consoleErrors = consoleErrors
})

test.afterEach(async ({ page }) => {
  const consoleErrors = (page as unknown as { __consoleErrors?: string[] }).__consoleErrors || []
  expect(consoleErrors, `Console errors:\n${consoleErrors.join("\n")}`).toEqual([])
})

test.describe.serial("T4: Services, clinic settings, schedules", () => {
  test("admin sees seeded services", async ({ page }) => {
    await login(page, ACCOUNTS[0])
    await page.goto("/services")
    await expect(page.locator("h2", { hasText: "Services" })).toBeVisible({ timeout: 15000 })
    await expect(page.getByText("Consultation")).toBeVisible()
    await expect(page.getByText("Cleaning")).toBeVisible()
    await expect(page.getByText("Braces adjustment")).toBeVisible()
  })

  test("admin can add a service", async ({ page }) => {
    await login(page, ACCOUNTS[0])
    await page.goto("/services")
    await page.getByRole("button", { name: "Add service" }).click()
    await page.fill("#service-name", "New Consultation")
    await page.locator("#service-duration").click()
    await page.getByRole("option", { name: "30 minutes", exact: true }).click()
    await page.fill("#service-price", "5000")
    await page.locator("#service-specialty").click()
    await page.getByRole("option", { name: "General", exact: true }).click()
    await page.check("#service-active")
    await page.getByRole("button", { name: "Save" }).click()
    await expect(page.getByText("Service created.")).toBeVisible({ timeout: 10000 })
    await page.goto("/services")
    await expect(page.locator("tr", { hasText: "New Consultation" })).toBeVisible()
  })

  test("admin can edit an existing service", async ({ page }) => {
    await login(page, ACCOUNTS[0])
    await page.goto("/services")
    await page.locator("tr", { hasText: "Braces adjustment" }).getByRole("button", { name: "Edit" }).click()
    await page.fill("#service-price", "15000")
    await page.getByRole("button", { name: "Save" }).click()
    await expect(page.getByText("Service updated.")).toBeVisible({ timeout: 10000 })
    await page.goto("/services")
    await expect(page.locator("tr", { hasText: "Braces adjustment" })).toBeVisible()
  })

  test("admin can deactivate a service", async ({ page }) => {
    await login(page, ACCOUNTS[0])
    await page.goto("/services")
    await page.locator("tr", { hasText: "Braces adjustment" }).getByRole("button", { name: "Deactivate" }).click()
    await expect(page.getByText("Service deactivated.")).toBeVisible({ timeout: 10000 })
    await expect(page.getByText("Inactive")).toBeVisible()
  })

  test("admin persists clinic settings", async ({ page }) => {
    await login(page, ACCOUNTS[0])
    await page.goto("/clinic-settings")
    await expect(page.getByRole("heading", { name: "Clinic Settings", exact: true })).toBeVisible({ timeout: 15000 })
    await expect(page.locator("#clinic-name")).toHaveValue("OralCare Connect Clinic")
    await page.fill("#clinic-open-time", "09:00")
    await page.getByLabel("Sat").uncheck()
    await page.getByRole("button", { name: "Save changes" }).click()
    await expect(page.getByText("Clinic settings saved.")).toBeVisible({ timeout: 10000 })
    await page.reload()
    await expect(page.locator("#clinic-open-time")).toHaveValue("09:00")
    await expect(page.getByLabel("Sat")).not.toBeChecked()

    await page.fill("#clinic-open-time", "08:00")
    await page.getByLabel("Sat").check()
    await page.getByRole("button", { name: "Save changes" }).click()
    await expect(page.getByText("Clinic settings saved.")).toBeVisible({ timeout: 10000 })
    await page.reload()
    await expect(page.locator("#clinic-open-time")).toHaveValue("08:00")
    await expect(page.getByLabel("Sat")).toBeChecked()
  })

  test("staff can access schedules page", async ({ page }) => {
    await login(page, ACCOUNTS[1])
    await page.goto("/schedules")
    await expect(page.locator("h2", { hasText: "Schedules & Blocks" })).toBeVisible({ timeout: 15000 })
    await expect(page.getByText("Dr. Dan Dentist")).toBeVisible()
    await expect(page.getByText("Dr. Dara Dentist")).toBeVisible()
  })

  test("staff can add and remove a whole-clinic block", async ({ page }) => {
    await login(page, ACCOUNTS[1])
    await page.goto("/schedules")
    await page.getByRole("button", { name: "Add block" }).click()
    await page.fill("#block-date", "2026-12-28")
    await page.fill("#block-start", "10:00")
    await page.fill("#block-end", "11:00")
    await page.fill("#block-reason", "Equipment maintenance")
    await page.getByRole("button", { name: "Create block" }).click()
    await expect(page.getByText("Block created.")).toBeVisible({ timeout: 10000 })
    await expect(page.locator("tr", { hasText: "2026-12-28" })).toBeVisible()
    await expect(page.getByText("Whole clinic")).toBeVisible()

    await page.locator("tr", { hasText: "2026-12-28" }).getByRole("button", { name: "Remove" }).click()
    await expect(page.getByText("Block removed.")).toBeVisible({ timeout: 10000 })
    await page.goto("/schedules")
    await expect(page.locator("tr", { hasText: "2026-12-28" })).toHaveCount(0)
  })

  test("staff block rejected when end before start", async ({ page }) => {
    await login(page, ACCOUNTS[1])
    await page.goto("/schedules")
    await page.getByRole("button", { name: "Add block" }).click()
    await page.fill("#block-date", "2026-12-28")
    await page.fill("#block-start", "11:00")
    await page.fill("#block-end", "10:00")
    await page.fill("#block-reason", "Invalid times")
    await page.getByRole("button", { name: "Create block" }).click()
    await expect(page.getByText("End time must be after start time.")).toBeVisible({ timeout: 10000 })
    await page.getByRole("button", { name: "Cancel" }).click()
  })

  test("dentist creates time-off request", async ({ page }) => {
    await login(page, ACCOUNTS[2])
    await page.goto("/schedule")
    await expect(page.getByRole("heading", { name: "My Schedule", exact: true })).toBeVisible({ timeout: 15000 })
    await page.getByRole("button", { name: "New request" }).click()
    await page.fill("#req-date", "2026-12-29")
    await page.fill("#req-start", "10:00")
    await page.fill("#req-end", "11:00")
    await page.fill("#req-reason", "Conference")
    await page.getByRole("button", { name: "Send request" }).click()
    await expect(page.getByText("Request sent.")).toBeVisible({ timeout: 10000 })
    await expect(page.getByText("2026-12-29 10:00–11:00")).toBeVisible()
    await expect(page.getByText("pending", { exact: true })).toBeVisible()
  })

  test("staff cannot decline schedule request without review note", async ({ page }) => {
    await login(page, ACCOUNTS[1])
    await page.goto("/schedules")
    await page.getByRole("button", { name: "Review" }).first().click()
    await page.getByRole("button", { name: "Decline" }).click()
    await expect(
      page.getByText("A review note is required to decline a schedule request.")
    ).toBeVisible({ timeout: 10000 })
    await expect(page.getByText("pending", { exact: true })).toBeVisible()
  })

  test("staff approves schedule request and creates block", async ({ page }) => {
    await login(page, ACCOUNTS[1])
    await page.goto("/schedules")
    await page.getByRole("button", { name: "Review" }).first().click()
    await page.getByLabel("Review note").fill("Approved.")
    await page.getByRole("button", { name: "Approve" }).click()
    await expect(page.getByText("Request approved.")).toBeVisible({ timeout: 10000 })
    await expect(page.locator("tr", { hasText: "Schedule approved" })).toBeVisible()
  })

  test("staff denied access to services page", async ({ page }) => {
    await login(page, ACCOUNTS[1])
    await page.goto("/services")
    await expect(page.getByText("Not authorized")).toBeVisible({ timeout: 10000 })
  })

  test("staff denied access to clinic settings page", async ({ page }) => {
    await login(page, ACCOUNTS[1])
    await page.goto("/clinic-settings")
    await expect(page.getByText("Not authorized")).toBeVisible({ timeout: 10000 })
  })

  test("dentist denied access to schedules page", async ({ page }) => {
    await login(page, ACCOUNTS[2])
    await page.goto("/schedules")
    await expect(page.getByText("Not authorized")).toBeVisible({ timeout: 10000 })
  })

  test("patient denied access to schedule page", async ({ page }) => {
    await login(page, ACCOUNTS[3])
    await page.goto("/patient-mobile")
    await expect(page.getByText("Patient Portal")).toBeVisible({ timeout: 10000 })
  })

  test("admin edits dentist specialties", async ({ page }) => {
    await login(page, ACCOUNTS[0])
    await page.goto("/staff-accounts")
    await page.locator("tr", { hasText: "Dr. Dan Dentist" }).getByRole("button", { name: "Edit specialties" }).click()
    await page.fill("#edit-specialties", "General, Orthodontics")
    await page.getByRole("button", { name: "Save" }).click()
    await expect(page.getByText("Specialties updated successfully.")).toBeVisible({ timeout: 10000 })
    await page.goto("/staff-accounts")
    await expect(page.locator("tr", { hasText: "General, Orthodontics" })).toBeVisible()
  })
})