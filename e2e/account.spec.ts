import { expect, signIn, test } from "./fixtures"

/** The account console sections we ship, by where they sit in the sidebar. */
const SECTIONS = [
  { nav: ["Personal info"], heading: "Personal info", path: "/" },
  {
    nav: ["Account security", "Signing in"],
    heading: "Signing in",
    path: "/account-security/signing-in"
  },
  {
    nav: ["Account security", "Device activity"],
    heading: "Device activity",
    path: "/account-security/device-activity"
  },
  // The page is titled "Application" in the release built on Keycloak 26.7.
  { nav: ["Applications"], heading: /^Applications?$/, path: "/applications" }
]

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
    const main = page.getByRole("main")
    await expect(
      main.getByRole("heading", { name: section.heading, level: 1 })
    ).toBeVisible()
    await expect(main).not.toBeEmpty()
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
    await expect(
      page.getByRole("main").getByRole("heading", { name: section.heading, level: 1 })
    ).toBeVisible()
  })
}

test("saves a change to personal info", async ({ page }) => {
  const firstName = page.getByRole("textbox", { name: "First name" })
  await firstName.fill("Tested")
  await page.getByRole("button", { name: "Save" }).click()
  await expect(page.getByText("Your account has been updated.")).toBeVisible()

  await page.reload()
  await expect(firstName).toHaveValue("Tested")

  // The password page greets the user by this name in the tests that follow.
  await firstName.fill("Test")
  await page.getByRole("button", { name: "Save" }).click()
  await expect(page.getByText("Your account has been updated.")).toBeVisible()
})
