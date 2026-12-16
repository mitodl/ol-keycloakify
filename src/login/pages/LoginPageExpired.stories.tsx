import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { createKcPageStory } from "../KcPageStory"

const { KcPageStory } = createKcPageStory({ pageId: "login-page-expired.ftl" })

const meta = {
  title: "login/login-page-expired.ftl",
  component: KcPageStory
} satisfies Meta<typeof KcPageStory>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: () => <KcPageStory />
}

/**
 * WithErrorMessage:
 * - Purpose: Tests behavior when an error message is displayed along with the page expiration message.
 * - Scenario: Simulates a case where the session expired due to an error, and an error message is displayed alongside the expiration message.
 * - Key Aspect: Ensures that error messages are displayed correctly in addition to the page expiration notice.
 */
export const WithErrorMessage: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        url: {
          loginRestartFlowUrl: "/mock-restart-flow",
          loginAction: "/mock-continue-login"
        },
        message: {
          type: "error",
          summary: "An error occurred while processing your session."
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "Page has expired" })).toBeVisible()
    await expect(canvas.getByRole("alert")).toHaveTextContent("An error occurred while processing your session.")
    const [restart, resume] = canvas.getAllByRole("link", { name: "Click here" })
    await expect(restart).toHaveAttribute("href", "/mock-restart-flow")
    await expect(resume).toHaveAttribute("href", "/mock-continue-login")
  }
}
