import type { Locator } from "@playwright/test"
import { realmApi, resetTestUser } from "./admin"
import { ACCOUNT_URL, TEST_USER } from "./constants"
import { expect, signIn, test } from "./fixtures"

/**
 * The account console sections we ship, by where they sit in the sidebar. Each page
 * shows its title before its data loads, so every section also names a row that only
 * renders once the page has fetched and listed what belongs to the test user.
 */
const SECTIONS: {
  nav: string[]
  heading: string | RegExp
  path: string
  content: (main: Locator) => Locator
}[] = [
  {
    nav: ["Personal info"],
    heading: "Personal info",
    path: "/",
    content: main => main.getByRole("textbox", { name: "Email" })
  },
  {
    nav: ["Account security", "Signing in"],
    heading: "Signing in",
    path: "/account-security/signing-in",
    content: main => main.getByRole("listitem").filter({ hasText: "My password" })
  },
  {
    nav: ["Account security", "Device activity"],
    heading: "Device activity",
    path: "/account-security/device-activity",
    content: main => main.getByText("Current session")
  },
  {
    nav: ["Applications"],
    // The page is titled "Application" in the release built on Keycloak 26.7.
    heading: /^Applications?$/,
    path: "/applications",
    content: main => main.getByRole("listitem").filter({ hasText: "Account Console" })
  }
]

async function expectSection(main: Locator, section: (typeof SECTIONS)[number]) {
  await expect(
    main.getByRole("heading", { name: section.heading, level: 1 })
  ).toBeVisible()
  await expect(section.content(main)).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await signIn(page)
})

test("reaches every section from the sidebar", async ({ page }) => {
  const sidebar = page.getByRole("navigation", { name: "Global" })
  // Start from the end so the first click leaves Personal info and the last returns to it.
  for (const section of [...SECTIONS.slice(1), SECTIONS[0]]) {
    for (const item of section.nav) {
      const link = sidebar.getByRole("link", { name: item, exact: true })
      if (await link.isVisible()) {
        await link.click()
      } else {
        // A group (Account security) is a button that expands to show its links.
        const group = sidebar.getByRole("button", { name: item, exact: true })
        if ((await group.getAttribute("aria-expanded")) !== "true") {
          await group.click()
        }
      }
    }
    await expectSection(page.getByRole("main"), section)
    await expect(page).toHaveURL(
      new RegExp(`/account${section.path === "/" ? "/?$" : section.path}`)
    )
  }
})

for (const section of SECTIONS) {
  test(`loads ${section.nav.at(-1)} from its URL`, async ({ page }) => {
    const url = new URL(page.url())
    url.pathname = `${url.pathname.replace(/\/$/, "")}${section.path === "/" ? "" : section.path}`
    await page.goto(url.href)
    await expectSection(page.getByRole("main"), section)
  })
}

test.describe("personal info", () => {
  // The password page greets the user by name in the tests that follow, so put the name
  // back however this test ends, without depending on the page that may have broken.
  test.afterEach(async () => {
    await resetTestUser()
  })

  test("saves a change to personal info", async ({ page }) => {
    await expect(page.getByRole("textbox", { name: "Email" })).toHaveValue(
      TEST_USER.email
    )
    const firstName = page.getByRole("textbox", { name: "First name" })
    await firstName.fill("Tested")
    await page.getByRole("button", { name: "Save" }).click()
    await expect(page.getByText("Your account has been updated.")).toBeVisible()

    await page.reload()
    await expect(firstName).toHaveValue("Tested")
  })
})

test.describe("dark mode", () => {
  test.use({ colorScheme: "dark" })

  test.afterEach(async () => {
    await realmApi("PUT", "", { attributes: { darkMode: "true" } })
  })

  // Keycloak 26.8 made darkMode a required field of the account console's environment.
  test("follows the browser's color scheme unless the realm turns dark mode off", async ({
    page
  }) => {
    const root = page.locator("html")
    await expect(root).toHaveClass(/\bpf-v5-theme-dark\b/)

    await realmApi("PUT", "", { attributes: { darkMode: "false" } })
    // Through Keycloak again: the dev server page carries the kcContext it was sent.
    await page.goto(ACCOUNT_URL)
    await expect(
      page.getByRole("heading", { name: "Personal info", level: 1 })
    ).toBeVisible()
    await expect(root).not.toHaveClass(/\bpf-v5-theme-dark\b/)
  })
})
