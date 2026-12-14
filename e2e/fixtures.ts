import { test as base, expect, type Page } from "@playwright/test"
import { ACCOUNT_URL, TEST_USER } from "./constants"

/**
 * Console errors that are not regressions in this repo, each with why it is tolerated.
 * Anything else logged at error level, and any uncaught page error, fails the test.
 */
const TOLERATED_CONSOLE_ERRORS: { pattern: RegExp; reason: string }[] = [
  {
    pattern: /unique "key" prop[\s\S]*It was passed a child from DeviceActivity\./,
    reason:
      "Upstream DeviceActivity renders a list without keys, in both 26.7.0 and 26.8.2."
  }
]

export const test = base.extend<{ pageProblems: string[] }>({
  pageProblems: [
    async ({ page }, use) => {
      const problems: string[] = []
      page.on("pageerror", error =>
        problems.push(`page error at ${page.url()}: ${error.stack ?? error.message}`)
      )
      page.on("console", message => {
        if (message.type() !== "error") {
          return
        }
        const text = message.text()
        if (TOLERATED_CONSOLE_ERRORS.some(({ pattern }) => pattern.test(text))) {
          return
        }
        problems.push(`console error at ${page.url()}: ${text}`)
      })
      await use(problems)
      expect(problems, "page errors and console errors").toEqual([])
    },
    // Every test collects them, whether or not it names the fixture.
    { auto: true }
  ]
})

/** Signs the test user in through our login theme, starting from the account console. */
export async function signIn(page: Page) {
  await page.goto(ACCOUNT_URL)
  await page.getByLabel("Email").fill(TEST_USER.email)
  await page.getByRole("button", { name: "Next" }).click()
  await expect(
    page.getByRole("heading", { name: `Hello, ${TEST_USER.fullName}!` })
  ).toBeVisible()
  await page.getByLabel("Password", { exact: true }).fill(TEST_USER.password)
  await page.getByRole("button", { name: "Next" }).click()
  await expect(
    page.getByRole("heading", { name: "Personal info", level: 1 })
  ).toBeVisible()
}

export { expect }
