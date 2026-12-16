import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { createKcPageStory } from "../KcPageStory"
import { getSubmissions } from "../storySubmissions"

const { KcPageStory } = createKcPageStory({ pageId: "login-password.ftl" })

const meta = {
  title: "login/login-password.ftl",
  component: KcPageStory
} satisfies Meta<typeof KcPageStory>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: () => <KcPageStory />
}

export const WithUserFullname: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        realm: {
          resetPasswordAllowed: true
        },
        url: {
          loginAction: "/mock-login",
          loginResetCredentialsUrl: "/mock-reset-password"
        },
        loginAttempt: {
          userFullname: "First Last"
        }
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Hello, First Last!" })).toBeVisible()
    await expect(canvas.getByRole("link", { name: "Reset password?" })).toHaveAttribute("href", "/mock-reset-password")

    const password = canvas.getByLabelText("Password")
    await userEvent.type(password, "hunter22")
    await expect(password).toHaveAttribute("type", "password")
    await userEvent.click(canvas.getByRole("button", { name: "Show password" }))
    await expect(password).toHaveAttribute("type", "text")

    const next = canvas.getByRole("button", { name: "Next" })
    await userEvent.click(next)
    const [submission] = getSubmissions()
    await expect(submission.action).toBe("/mock-login")
    await expect(submission.fields.get("password")).toBe("hunter22")
    await expect(next).toBeDisabled()
  }
}

/**
 * WithPasswordError:
 * - Purpose: Tests the behavior when an error occurs in the password field (e.g., incorrect password).
 * - Scenario: Simulates a scenario where an invalid password is entered, and an error message is displayed.
 * - Key Aspect: Ensures that the password input field displays error messages correctly.
 */
export const WithPasswordError: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        realm: {
          resetPasswordAllowed: true
        },
        url: {
          loginAction: "/mock-login",
          loginResetCredentialsUrl: "/mock-reset-password"
        },
        messagesPerField: {
          existsError: (field: string) => field === "password",
          get: () => "The password you have entered is incorrect. Please try again or select Reset Password below."
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByLabelText("Password")).toHaveAttribute("aria-invalid", "true")
    await expect(canvas.getByText(/The password you have entered is incorrect/)).toBeVisible()
  }
}

export const WithPasswordGlobalError: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        realm: {
          resetPasswordAllowed: true
        },
        url: {
          loginAction: "/mock-login",
          loginResetCredentialsUrl: "/mock-reset-password"
        },
        message: {
          summary: "The password you have entered is incorrect. Please try again or select Reset Password below.",
          type: "error"
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("alert")).toHaveTextContent(/The password you have entered is incorrect/)
  }
}

/**
 * WithoutResetPasswordOption:
 * - Purpose: Tests the behavior when the reset password option is disabled.
 * - Scenario: Simulates a scenario where the `resetPasswordAllowed` is set to `false`, and the "Forgot Password" link is not rendered.
 * - Key Aspect: Ensures that the component handles cases where resetting the password is not allowed.
 */
export const WithoutResetPasswordOption: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        realm: {
          resetPasswordAllowed: false
        },
        url: {
          loginAction: "/mock-login",
          loginResetCredentialsUrl: "/mock-reset-password"
        },
        messagesPerField: {
          existsError: () => false
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByLabelText("Password")).toBeVisible()
    await expect(canvas.queryByRole("link", { name: "Reset password?" })).toBeNull()
  }
}
