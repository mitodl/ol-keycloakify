import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { createKcPageStory } from "../KcPageStory"
import { getSubmissions } from "../storySubmissions"

const { KcPageStory } = createKcPageStory({ pageId: "update-email.ftl" })

const meta = {
  title: "login/update-email.ftl",
  component: KcPageStory
} satisfies Meta<typeof KcPageStory>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: () => <KcPageStory kcContext={{ url: { loginAction: "/mock-login-action" } }} />,
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Update your email" })).toBeVisible()
    const email = canvas.getByLabelText("Email")
    await userEvent.clear(email)
    await userEvent.type(email, "changed@example.com")
    await userEvent.tab()
    await expect(canvas.queryByRole("button", { name: "Cancel" })).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Next" }))

    const [submission] = getSubmissions()
    await expect(submission.action).toBe("/mock-login-action")
    await expect(submission.fields.get("email")).toBe("changed@example.com")
  }
}

/**
 * WithAppInitiatedAction:
 * - Purpose: Tests when the form is displayed as part of an application-initiated action.
 * - Scenario: The component renders the form with additional buttons like "Cancel."
 * - Key Aspect: Ensures the "Cancel" button is visible and functional during app-initiated actions.
 */
export const WithAppInitiatedAction: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        url: {
          loginAction: "/mock-login-action"
        },
        messagesPerField: {
          exists: () => false
        },
        isAppInitiatedAction: true
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Cancel" }))
    await expect(getSubmissions()[0].fields.get("cancel-aia")).toBe("true")
  }
}
