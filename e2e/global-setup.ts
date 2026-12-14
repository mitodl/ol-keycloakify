import { ACCOUNT_DEV_SERVER_URL, KEYCLOAK_URL, REALM, TEST_USER } from "./constants"

/**
 * `keycloakify start-keycloak` imports a stock test realm, whose browser flow shows
 * login.ftl first with no user identified yet. Our login theme renders that page as
 * "Password required" (ol-spi reports needsPassword until it knows the user), so the
 * realm is reshaped here to sign in the way olapps does: identity-first through the
 * organization authenticator, then the password form for the user it found.
 *
 * Mirrors create_organization_browser_flows in ol-infrastructure
 * (src/ol_infrastructure/substructure/keycloak/org_flows.py) and the realm settings in
 * olapps.py, with two steps left out. has-credential-authenticator is missing from the
 * ol-spi jar in keycloak-resources; it sends an unknown address to registration and a
 * user without a credential to a password reset, which the test user never is. The
 * conditional OTP subflow only applies to users who have set up OTP.
 */
const FLOW_ALIAS = "ol-e2e-browser"
const FORMS_ALIAS = "ol-e2e-browser-forms"
const DEV_SERVER_TIMEOUT_MS = 120_000
const DEV_SERVER_PROBE_TIMEOUT_MS = 5_000

type Execution = {
  id: string
  providerId?: string
  displayName: string
  requirement: string
}

async function adminToken(): Promise<string> {
  const response = await fetch(
    `${KEYCLOAK_URL}/realms/master/protocol/openid-connect/token`,
    {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "password",
        client_id: "admin-cli",
        username: "admin",
        password: "admin"
      })
    }
  )
  if (!response.ok) {
    throw new Error(
      `Keycloak admin login failed: ${response.status} ${await response.text()}`
    )
  }
  return ((await response.json()) as { access_token: string }).access_token
}

/**
 * Playwright's webServer waits for Keycloak only. The account console redirects to the
 * Vite dev server, which start-keycloak brings up on its own schedule.
 */
async function waitForDevServer() {
  const deadline = Date.now() + DEV_SERVER_TIMEOUT_MS
  while (Date.now() < deadline) {
    const response = await fetch(ACCOUNT_DEV_SERVER_URL, {
      signal: AbortSignal.timeout(DEV_SERVER_PROBE_TIMEOUT_MS)
    }).catch(() => undefined)
    if (response?.ok) {
      return
    }
    await new Promise(resolve => setTimeout(resolve, 1000))
  }
  throw new Error(
    `The account console dev server at ${ACCOUNT_DEV_SERVER_URL} never answered`
  )
}

export default async function globalSetup() {
  await waitForDevServer()
  const token = await adminToken()

  async function admin(method: string, path: string, body?: unknown) {
    const response = await fetch(`${KEYCLOAK_URL}/admin/realms/${REALM}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body)
    })
    if (!response.ok) {
      throw new Error(
        `${method} ${path} failed: ${response.status} ${await response.text()}`
      )
    }
    return response.status === 204 || response.headers.get("content-length") === "0"
      ? undefined
      : response.json()
  }

  // Rebuild the flow on every run, so a run against a reused container starts from the
  // same state. A bound flow cannot be deleted, so unbind it first.
  await admin("PUT", "", { browserFlow: "browser" })
  const flows = (await admin("GET", "/authentication/flows")) as {
    id: string
    alias: string
  }[]
  const existing = flows.find(flow => flow.alias === FLOW_ALIAS)
  if (existing !== undefined) {
    await admin("DELETE", `/authentication/flows/${existing.id}`)
  }

  await admin("POST", "/authentication/flows", {
    alias: FLOW_ALIAS,
    providerId: "basic-flow",
    topLevel: true,
    builtIn: false
  })
  const flowPath = `/authentication/flows/${FLOW_ALIAS}/executions`
  for (const provider of [
    "auth-cookie",
    "identity-provider-redirector",
    "organization"
  ]) {
    await admin("POST", `${flowPath}/execution`, { provider })
  }
  await admin("POST", `${flowPath}/flow`, {
    alias: FORMS_ALIAS,
    type: "basic-flow",
    provider: "registration-page-form"
  })
  await admin("POST", `/authentication/flows/${FORMS_ALIAS}/executions/execution`, {
    provider: "auth-username-password-form"
  })

  const requirements: Record<string, string> = {
    "auth-cookie": "ALTERNATIVE",
    "identity-provider-redirector": "ALTERNATIVE",
    organization: "ALTERNATIVE",
    [FORMS_ALIAS]: "ALTERNATIVE",
    "auth-username-password-form": "REQUIRED"
  }
  for (const execution of (await admin("GET", flowPath)) as Execution[]) {
    const requirement = requirements[execution.providerId ?? execution.displayName]
    if (requirement === undefined) {
      throw new Error(
        `Unexpected execution in ${FLOW_ALIAS}: ${JSON.stringify(execution)}`
      )
    }
    await admin("PUT", flowPath, { ...execution, requirement })
  }

  await admin("PUT", "", {
    browserFlow: FLOW_ALIAS,
    organizationsEnabled: true,
    loginWithEmailAllowed: true,
    registrationEmailAsUsername: true,
    registrationAllowed: true,
    resetPasswordAllowed: true,
    duplicateEmailsAllowed: false
  })

  // The organization authenticator steps aside in a realm with no organizations, which
  // would drop the flow straight to the password form with no user. This stands in for
  // olapps' MIT organization.
  const organizations = (await admin(
    "GET",
    "/organizations?search=mit&exact=true"
  )) as unknown[]
  if (organizations.length === 0) {
    await admin("POST", "/organizations", {
      name: "mit",
      alias: "mit",
      domains: [{ name: "mit.edu" }]
    })
  }

  // The test realm's profile has keycloakify's sample favourite_pet attribute, required
  // of users; olapps has nothing like it, and it would hold registration back.
  const profile = (await admin("GET", "/users/profile")) as {
    attributes: { name: string }[]
  }
  await admin("PUT", "/users/profile", {
    ...profile,
    attributes: profile.attributes.filter(attribute => attribute.name !== "favourite_pet")
  })

  // A user of our own rather than keycloakify's testuser: in an email-as-username realm,
  // updating testuser renames it to its email, and start-keycloak's realm backup then
  // adds a second testuser with the same id, which Keycloak refuses to import on the
  // next start. Reset on every run because account.spec.ts edits the first name, and
  // the password page greets the user by name.
  const user = {
    username: TEST_USER.email,
    email: TEST_USER.email,
    emailVerified: true,
    enabled: true,
    firstName: TEST_USER.firstName,
    lastName: TEST_USER.lastName,
    requiredActions: []
  }
  const findUser = async () =>
    (
      (await admin(
        "GET",
        `/users?email=${encodeURIComponent(TEST_USER.email)}&exact=true`
      )) as { id: string }[]
    )[0]
  if ((await findUser()) === undefined) {
    await admin("POST", "/users", user)
  }
  const { id } = await findUser()
  // Creating the user adds the realm's default required actions (accepting the terms),
  // whatever requiredActions the request names; the update clears them.
  await admin("PUT", `/users/${id}`, user)
  await admin("PUT", `/users/${id}/reset-password`, {
    type: "password",
    value: TEST_USER.password,
    temporary: false
  })
}
