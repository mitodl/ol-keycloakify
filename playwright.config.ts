import { defineConfig, devices } from "@playwright/test"
import { KEYCLOAK_URL, REALM } from "./e2e/constants"

// The Keycloak release we deploy: KEYCLOAK_VERSION in ol-infrastructure's
// src/bridge/lib/versions.py. Bump both together.
const KEYCLOAK_VERSION = "26.8.2"

const ONE_MINUTE_MS = 60_000

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  // One Keycloak, one test user, one session store: tests that sign in and out would
  // race each other's sessions.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  timeout: ONE_MINUTE_MS,
  // The first visit to each account console route waits on the Vite dev server
  // compiling it.
  expect: { timeout: 15_000 },
  use: {
    baseURL: KEYCLOAK_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure"
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Builds the theme jar (Maven), starts Keycloak in Docker with it, and serves the
    // account console from a Vite dev server on 5173.
    command: `keycloakify start-keycloak --keycloak-version ${KEYCLOAK_VERSION}`,
    url: `${KEYCLOAK_URL}/realms/${REALM}`,
    reuseExistingServer: !process.env.CI,
    // The first run pulls the Keycloak image and the Maven dependencies.
    timeout: 10 * ONE_MINUTE_MS,
    stdout: "pipe",
    stderr: "pipe"
  }
})
