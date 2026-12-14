import { adminApi, realmApi, resetTestUser } from "./admin"
import { ACCOUNT_DEV_SERVER_URL, REALM } from "./constants"

/**
 * The suite runs in a realm of its own, rebuilt on every run, rather than in the myrealm
 * that `keycloakify start-keycloak` imports. start-keycloak backs myrealm up to
 * .keycloakify/realm-kc-26.json whenever it changes and imports that file again on the
 * next start, so changing myrealm here would carry into `yarn start`. It doesn't back up
 * other realms, so this one goes away with the container.
 *
 * The realm signs in the way olapps does: identity-first through the organization
 * authenticator, then the password form for the user it found. That mirrors
 * create_organization_browser_flows in ol-infrastructure
 * (src/ol_infrastructure/substructure/keycloak/org_flows.py) and the realm settings in
 * olapps.py, with two steps left out. has-credential-authenticator is missing from the
 * ol-spi jar in keycloak-resources; it sends an unknown address to registration and a
 * user without a credential to a password reset, which the test user never is. The
 * conditional OTP subflow only applies to users who have set up OTP.
 */
const THEME = "ol-learn"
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

type Client = {
  id: string
  redirectUris: string[]
}

/**
 * Playwright's webServer waits for Keycloak only. The account console redirects to the
 * Vite dev server, which that readiness check doesn't cover.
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

async function createBrowserFlow() {
  await realmApi("POST", "/authentication/flows", {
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
    await realmApi("POST", `${flowPath}/execution`, { provider })
  }
  await realmApi("POST", `${flowPath}/flow`, {
    alias: FORMS_ALIAS,
    type: "basic-flow",
    provider: "registration-page-form"
  })
  await realmApi("POST", `/authentication/flows/${FORMS_ALIAS}/executions/execution`, {
    provider: "auth-username-password-form"
  })

  const requirements: Record<string, string> = {
    "auth-cookie": "ALTERNATIVE",
    "identity-provider-redirector": "ALTERNATIVE",
    organization: "ALTERNATIVE",
    [FORMS_ALIAS]: "ALTERNATIVE",
    "auth-username-password-form": "REQUIRED"
  }
  for (const execution of (await realmApi("GET", flowPath)) as Execution[]) {
    const requirement = requirements[execution.providerId ?? execution.displayName]
    if (requirement === undefined) {
      throw new Error(
        `Unexpected execution in ${FLOW_ALIAS}: ${JSON.stringify(execution)}`
      )
    }
    await realmApi("PUT", flowPath, { ...execution, requirement })
  }
}

export default async function globalSetup() {
  await waitForDevServer()

  const realms = (await adminApi("GET", "")) as { realm: string }[]
  if (realms.some(realm => realm.realm === REALM)) {
    await adminApi("DELETE", `/${REALM}`)
  }
  await adminApi("POST", "", {
    realm: REALM,
    enabled: true,
    loginTheme: THEME,
    accountTheme: THEME,
    emailTheme: THEME
  })

  // The account theme hands the page to the Vite dev server, whose console then signs in
  // with a redirect back to itself.
  const [accountConsole] = (await realmApi(
    "GET",
    "/clients?clientId=account-console"
  )) as Client[]
  await realmApi("PUT", `/clients/${accountConsole.id}`, {
    ...accountConsole,
    redirectUris: [...accountConsole.redirectUris, `${ACCOUNT_DEV_SERVER_URL}/*`],
    webOrigins: [ACCOUNT_DEV_SERVER_URL]
  })

  await createBrowserFlow()
  await realmApi("PUT", "", {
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
  await realmApi("POST", "/organizations", {
    name: "mit",
    alias: "mit",
    domains: [{ name: "mit.edu" }]
  })

  await resetTestUser()
}
