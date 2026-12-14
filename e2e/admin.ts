import { KEYCLOAK_URL, REALM, TEST_USER } from "./constants"

/**
 * Logs in as the admin start-keycloak bootstraps. Each call gets a fresh token, because
 * a master realm access token expires after a minute.
 */
async function adminToken() {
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

/** Calls the admin REST API at a path under /admin/realms. */
export async function adminApi(
  method: string,
  path: string,
  body?: unknown
): Promise<unknown> {
  const response = await fetch(`${KEYCLOAK_URL}/admin/realms${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${await adminToken()}`,
      "Content-Type": "application/json"
    },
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

/** Calls the admin REST API for the test realm. */
export function realmApi(method: string, path: string, body?: unknown) {
  return adminApi(method, `/${REALM}${path}`, body)
}

/**
 * Creates the test user, or puts it back as the tests expect it: named "Test User",
 * which the password page greets, with its password and no pending required actions.
 */
export async function resetTestUser() {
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
      (await realmApi(
        "GET",
        `/users?email=${encodeURIComponent(TEST_USER.email)}&exact=true`
      )) as {
        id: string
      }[]
    )[0]
  const existing = await findUser()
  if (existing === undefined) {
    await realmApi("POST", "/users", user)
  } else {
    await realmApi("PUT", `/users/${existing.id}`, user)
  }
  const { id } = await findUser()
  await realmApi("PUT", `/users/${id}/reset-password`, {
    type: "password",
    value: TEST_USER.password,
    temporary: false
  })
}
