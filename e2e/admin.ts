import { KEYCLOAK_URL, REALM, TEST_USER } from "./constants"

export type Admin = (method: string, path: string, body?: unknown) => Promise<unknown>

/** Calls the admin REST API for the test realm, as the admin start-keycloak bootstraps. */
export async function createAdmin(): Promise<Admin> {
  const tokenResponse = await fetch(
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
  if (!tokenResponse.ok) {
    throw new Error(
      `Keycloak admin login failed: ${tokenResponse.status} ${await tokenResponse.text()}`
    )
  }
  const { access_token: token } = (await tokenResponse.json()) as { access_token: string }

  return async (method, path, body) => {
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
}

/**
 * Creates the test user, or puts it back as the tests expect it: named "Test User",
 * which the password page greets, with its password and no pending required actions.
 *
 * A user of our own rather than keycloakify's testuser: in an email-as-username realm,
 * updating testuser renames it to its email, and start-keycloak's realm backup then adds
 * a second testuser with the same id, which Keycloak refuses to import on the next start.
 */
export async function resetTestUser(admin: Admin) {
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
