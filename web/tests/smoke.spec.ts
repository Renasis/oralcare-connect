import { test, expect } from "@playwright/test"

const accounts = [
  { email: "admin@example.test", password: "admin123", label: "Admin" },
  { email: "staff@example.test", password: "staff123", label: "Staff" },
  { email: "dentist1@example.test", password: "dentist123", label: "Dentist" },
  { email: "patient@example.test", password: "patient123", label: "Patient" },
  { email: "disabled@example.test", password: "disabled123", label: "Disabled" },
  { email: "pending@example.test", password: "pending123", label: "Pending" },
]

test.beforeEach(async ({ page }) => {
  const consoleErrors: string[] = []
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      // Browser logs "Failed to load resource..." for pre-auth Firestore
      // Listen/channel probes that the emulator answers with 400.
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
      // Firestore emulator returns 400 for pre-auth Listen/channel probes;
      // expected SDK noise, not an app error.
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

test("admin sees admin dashboard", async ({ page }) => {
  await page.goto("/login")
  await page.fill("#login-email", "admin@example.test")
  await page.fill("#login-password", "admin123")
  await page.click('button[type="submit"]')
  await expect(page.getByRole("heading", { name: "Admin Dashboard" })).toBeVisible({ timeout: 15000 })
})

test("staff sees staff dashboard", async ({ page }) => {
  await page.goto("/login")
  await page.fill("#login-email", "staff@example.test")
  await page.fill("#login-password", "staff123")
  await page.click('button[type="submit"]')
  await expect(page.getByRole("heading", { name: "Staff Dashboard" })).toBeVisible({ timeout: 15000 })
})

test("dentist sees dentist dashboard", async ({ page }) => {
  await page.goto("/login")
  await page.fill("#login-email", "dentist1@example.test")
  await page.fill("#login-password", "dentist123")
  await page.click('button[type="submit"]')
  await expect(page.getByRole("heading", { name: "Dentist Dashboard" })).toBeVisible({ timeout: 15000 })
})

test("patient sees patient portal", async ({ page }) => {
  await page.goto("/login")
  await page.fill("#login-email", "patient@example.test")
  await page.fill("#login-password", "patient123")
  await page.click('button[type="submit"]')
  await expect(page.getByRole("heading", { name: "Patient Portal" })).toBeVisible({ timeout: 15000 })
})

test("disabled account shows notice and is signed out", async ({ page }) => {
  await page.goto("/login")
  await page.fill("#login-email", "disabled@example.test")
  await page.fill("#login-password", "disabled123")
  await page.click('button[type="submit"]')
  await expect(page.getByText(/Your account is disabled/)).toBeVisible({ timeout: 15000 })
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible()
})

test("pending account shows notice and is signed out", async ({ page }) => {
  await page.goto("/login")
  await page.fill("#login-email", "pending@example.test")
  await page.fill("#login-password", "pending123")
  await page.click('button[type="submit"]')
  await expect(page.getByText(/Your account is pending/)).toBeVisible({ timeout: 15000 })
})

test("staff cannot open admin page", async ({ page }) => {
  await page.goto("/login")
  await page.fill("#login-email", "staff@example.test")
  await page.fill("#login-password", "staff123")
  await page.click('button[type="submit"]')
  await expect(page.getByRole("heading", { name: "Staff Dashboard" })).toBeVisible({ timeout: 15000 })
  await page.goto("/patients")
  await expect(page.getByText("Not authorized")).toBeVisible({ timeout: 10000 })
})

test("unknown address shows not found", async ({ page }) => {
  await page.goto("/does-not-exist")
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible({ timeout: 10000 })
})

test("admin can access profile", async ({ page }) => {
  await page.goto("/login")
  await page.fill("#login-email", "admin@example.test")
  await page.fill("#login-password", "admin123")
  await page.click('button[type="submit"]')
  await expect(page.getByRole("heading", { name: "Admin Dashboard" })).toBeVisible({ timeout: 15000 })
  await page.getByRole("link", { name: "Profile" }).click()
  await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible({ timeout: 15000 })
})

test("staff can access profile", async ({ page }) => {
  await page.goto("/login")
  await page.fill("#login-email", "staff@example.test")
  await page.fill("#login-password", "staff123")
  await page.click('button[type="submit"]')
  await expect(page.getByRole("heading", { name: "Staff Dashboard" })).toBeVisible({ timeout: 15000 })
  await page.getByRole("link", { name: "Profile" }).click()
  await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible({ timeout: 15000 })
})

test("dentist can access profile", async ({ page }) => {
  await page.goto("/login")
  await page.fill("#login-email", "dentist1@example.test")
  await page.fill("#login-password", "dentist123")
  await page.click('button[type="submit"]')
  await expect(page.getByRole("heading", { name: "Dentist Dashboard" })).toBeVisible({ timeout: 15000 })
  await page.getByRole("link", { name: "Profile" }).click()
  await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible({ timeout: 15000 })
})

test("patient can access profile", async ({ page }) => {
  await page.goto("/login")
  await page.fill("#login-email", "patient@example.test")
  await page.fill("#login-password", "patient123")
  await page.click('button[type="submit"]')
  await expect(page.getByRole("heading", { name: "Patient Portal" })).toBeVisible({ timeout: 15000 })
  await page.evaluate(() => {
    window.history.pushState({}, "", "/profile")
    window.dispatchEvent(new PopStateEvent("popstate"))
  })
  await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible({ timeout: 15000 })
})

test("unauthenticated user cannot access profile", async ({ page }) => {
  await page.goto("/profile")
  await expect(page).toHaveURL("/login", { timeout: 10000 })
})

test("admin changes system settings name and login page shows it", async ({ page }) => {
  await page.goto("/login")
  await page.fill("#login-email", "admin@example.test")
  await page.fill("#login-password", "admin123")
  await page.click('button[type="submit"]')
  await expect(page.getByRole("heading", { name: "Admin Dashboard" })).toBeVisible({ timeout: 15000 })

  await page.goto("/system-settings")
  await page.fill("#system-name", "Bright Smiles Clinic")
  await page.getByRole("button", { name: "Save changes" }).click()
  await expect(page.getByText("System settings saved.")).toBeVisible({ timeout: 10000 })

  await page.getByRole("button", { name: "Sign out" }).click()
  await expect(page.getByRole("heading", { name: "Bright Smiles Clinic" })).toBeVisible({ timeout: 15000 })
})