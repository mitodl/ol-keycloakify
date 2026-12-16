import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { createKcPageStory } from "../KcPageStory"
import { getSubmissions } from "../storySubmissions"

const { KcPageStory } = createKcPageStory({ pageId: "login-reset-password.ftl" })

const meta = {
  title: "login/login-reset-password.ftl",
  component: KcPageStory
} satisfies Meta<typeof KcPageStory>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: () => <KcPageStory />,
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "Reset Password" })).toBeVisible()
    await expect(canvas.getByLabelText("Username")).toBeVisible()
  }
}

export const WithEmailAsUsername: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        realm: {
          loginWithEmailAllowed: true,
          registrationEmailAsUsername: true
        },
        url: { loginAction: "/mock-login-action" }
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("Enter your email for a password reset link.")).toBeVisible()

    await userEvent.type(canvas.getByLabelText("Email"), "user@example.com")
    await userEvent.click(canvas.getByRole("button", { name: "Send Reset Email" }))

    const [submission] = getSubmissions()
    await expect(submission.action).toBe("/mock-login-action")
    await expect(submission.fields.get("username")).toBe("user@example.com")
  }
}
/**
 * WithUsernameError:
 * - Purpose: Tests behavior when an error occurs with the username input (e.g., invalid username).
 * - Scenario: The component displays an error message next to the username input field.
 * - Key Aspect: Ensures the username input shows error messages when validation fails.
 */
export const WithUsernameError: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        realm: {
          loginWithEmailAllowed: false,
          registrationEmailAsUsername: false,
          duplicateEmailsAllowed: false
        },
        url: {
          loginAction: "/mock-login-action",
          loginUrl: "/mock-login-url"
        },
        messagesPerField: {
          existsError: (field: string) => field === "username",
          get: () => "Invalid username"
        },
        auth: {
          attemptedUsername: "invalid_user"
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByLabelText("Username")).toHaveAttribute("aria-invalid", "true")
    await expect(canvas.getByText("Invalid username")).toBeVisible()
  }
}
