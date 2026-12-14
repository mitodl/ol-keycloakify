// keycloakify start-keycloak's defaults: Keycloak on 8080, the account console's Vite
// dev server on 5173, the realm and test user it imports, and the admin account it
// bootstraps.
export const KEYCLOAK_URL = "http://localhost:8080"
export const ACCOUNT_DEV_SERVER_URL = "http://localhost:5173"
export const REALM = "myrealm"
export const TEST_USER = {
  email: "testuser@gmail.com",
  password: "password123",
  fullName: "Test User"
}
export const ACCOUNT_URL = `${KEYCLOAK_URL}/realms/${REALM}/account`
