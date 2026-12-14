import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { createKcPageStory } from "../KcPageStory"
import { getSubmissions } from "../storySubmissions"

const { KcPageStory } = createKcPageStory({ pageId: "login-update-password.ftl" })

const meta = {
  title: "login/login-update-password.ftl",
  component: KcPageStory
} satisfies Meta<typeof KcPageStory>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: () => <KcPageStory kcContext={{}} />,
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Create a new password" })).toBeVisible()
    await userEvent.type(canvas.getByLabelText("New Password"), "correct horse")
    await userEvent.type(canvas.getByLabelText("Confirm password"), "correct horse")
    await expect(canvas.queryByRole("button", { name: "Cancel" })).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Next" }))

    const [submission] = getSubmissions()
    await expect(submission.fields.get("password-new")).toBe("correct horse")
    await expect(submission.fields.get("password-confirm")).toBe("correct horse")
    await expect(submission.fields.has("cancel-aia")).toBe(false)
  }
}

/**
 * WithPasswordError:
 * - Purpose: Tests when there is an error in the password input (e.g., invalid password).
 * - Scenario: Simulates the case where the user enters an invalid password, and an error message is displayed.
 * - Key Aspect: Ensures the password input field shows an error message when validation fails.
 */
export const WithPasswordError: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        url: {
          loginAction: "/mock-login-action"
        },
        messagesPerField: {
          existsError: (field: string) => field === "password",
          get: () => "Password must be at least 8 characters long."
        },
        isAppInitiatedAction: false
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByLabelText("New Password")).toHaveAttribute("aria-invalid", "true")
    await expect(canvas.getByLabelText("Confirm password")).toHaveAttribute("aria-invalid", "false")
    await expect(canvas.getByText("Password must be at least 8 characters long.")).toBeVisible()
  }
}

/**
 * WithPasswordConfirmError:
 * - Purpose: Tests when there is an error in the password confirmation input (e.g., passwords do not match).
 * - Scenario: Simulates the case where the user enters mismatching passwords, and an error message is displayed in the confirmation field.
 * - Key Aspect: Ensures that the password confirmation field shows an error when passwords do not match.
 */
export const WithPasswordConfirmError: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        url: {
          loginAction: "/mock-login-action"
        },
        messagesPerField: {
          existsError: (field: string) => field === "password-confirm",
          get: () => "Passwords do not match."
        },
        isAppInitiatedAction: false
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByLabelText("Confirm password")).toHaveAttribute("aria-invalid", "true")
    await expect(canvas.getByText("Passwords do not match.")).toBeVisible()
  }
}

/**
 * WithAppInitiatedAction:
 * - Purpose: Tests when the update password action was triggered by an app.
 * - Scenario: Simulates the case where the user presses a 'change password' button in an app and is redirected to Keycloak to change it.
 * - Key Aspect: Ensures the 'Cancel' button is shown correctly, which displays only when the action is app initiated.
 */
export const WithAppInitiatedAction: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        url: {
          loginAction: "/mock-login-action"
        },
        isAppInitiatedAction: true
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Cancel" }))

    const [submission] = getSubmissions()
    await expect(submission.action).toBe("/mock-login-action")
    await expect(submission.fields.get("cancel-aia")).toBe("true")
  }
}
