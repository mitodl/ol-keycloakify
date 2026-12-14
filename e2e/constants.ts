// keycloakify start-keycloak's defaults: Keycloak on 8080, the account console's Vite
// dev server on 5173, the realm it imports, and the admin account it bootstraps.
export const KEYCLOAK_URL = "http://localhost:8080"
export const ACCOUNT_DEV_SERVER_URL = "http://localhost:5173"
export const REALM = "myrealm"
export const ACCOUNT_URL = `${KEYCLOAK_URL}/realms/${REALM}/account`

// Created by global-setup.ts.
export const TEST_USER = {
  email: "e2e-user@example.com",
  password: "e2e-user-password",
  firstName: "Test",
  lastName: "User",
  fullName: "Test User"
}
