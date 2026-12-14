import { ACCOUNT_URL, TEST_USER } from "./constants"
import { expect, signIn, test } from "./fixtures"

test("signs in with the email page, then the password page", async ({ page }) => {
  await page.goto(ACCOUNT_URL)
  await expect(
    page.getByRole("heading", { name: "Enter your email to start." })
  ).toBeVisible()
  const next = page.getByRole("button", { name: "Next" })
  await expect(next).toBeDisabled()
  await page.getByLabel("Email").fill(TEST_USER.email)
  await next.click()

  await expect(
    page.getByRole("heading", { name: `Hello, ${TEST_USER.fullName}!` })
  ).toBeVisible()
  await expect(page.getByLabel("Email")).toHaveCount(0)
  await page.getByLabel("Password", { exact: true }).fill(TEST_USER.password)
  await page.getByRole("button", { name: "Next" }).click()

  await expect(
    page.getByRole("heading", { name: "Personal info", level: 1 })
  ).toBeVisible()
  await expect(page.getByRole("textbox", { name: "Email" })).toHaveValue(TEST_USER.email)
})

test("keeps the user on the password page after a wrong password", async ({ page }) => {
  await page.goto(ACCOUNT_URL)
  await page.getByLabel("Email").fill(TEST_USER.email)
  await page.getByRole("button", { name: "Next" }).click()
  await page.getByLabel("Password", { exact: true }).fill("not the password")
  await page.getByRole("button", { name: "Next" }).click()

  await expect(page.getByText("Invalid username or password.")).toBeVisible()
  await expect(
    page.getByRole("heading", { name: `Hello, ${TEST_USER.fullName}!` })
  ).toBeVisible()
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true"
  )
})

test("offers a password reset from the password page", async ({ page }) => {
  await page.goto(ACCOUNT_URL)
  await page.getByLabel("Email").fill(TEST_USER.email)
  await page.getByRole("button", { name: "Next" }).click()
  await page.getByRole("link", { name: "Reset password?" }).click()

  await expect(page.getByRole("heading", { name: "Reset Password" })).toBeVisible()
  await page.getByLabel("Email").fill(TEST_USER.email)
  await page.getByRole("button", { name: "Send Reset Email" }).click()

  // There is no mail server here, but Keycloak reports success either way so the page
  // does not reveal which addresses have accounts.
  await expect(page.getByRole("alert")).toContainText(
    "We emailed you instructions for setting your password. You should receive them shortly."
  )
  await expect(
    page.getByRole("heading", { name: "Enter your email to start." })
  ).toBeVisible()
  await expect(page.getByLabel("Email")).toHaveValue(TEST_USER.email)
})

test("registers a new account through our registration page", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`
  // Reuse the account console's own authorization request (it carries the PKCE
  // challenge the client requires) and ask for the registration page instead.
  await page.goto(ACCOUNT_URL)
  await expect(
    page.getByRole("heading", { name: "Enter your email to start." })
  ).toBeVisible()
  const registrationUrl = new URL(page.url())
  registrationUrl.searchParams.set("prompt", "create")
  await page.goto(registrationUrl.href)

  await expect(
    page.getByRole("heading", { name: "Join MIT Learn for free" })
  ).toBeVisible()
  const signUp = page.getByRole("button", { name: "Sign Up" })
  await expect(signUp).toBeDisabled()
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("First name").fill("End")
  await page.getByLabel("Last name").fill("ToEnd")
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery")
  await page.getByLabel("Confirm password", { exact: true }).fill("correct horse battery")
  await signUp.click()

  // The test realm makes accepting the terms a default required action, which olapps
  // does not, but the page is still ours to render.
  await expect(page.getByRole("heading", { name: "Terms and Conditions" })).toBeVisible()
  await page.getByRole("button", { name: "Accept" }).click()

  await expect(
    page.getByRole("heading", { name: "Personal info", level: 1 })
  ).toBeVisible()
  await expect(page.getByRole("textbox", { name: "Email" })).toHaveValue(email)
})

test("signs in again without a password while the session lasts", async ({ page }) => {
  await signIn(page)
  await page.goto(ACCOUNT_URL)
  await expect(
    page.getByRole("heading", { name: "Personal info", level: 1 })
  ).toBeVisible()
})
