import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { createKcPageStory } from "../KcPageStory"

const { KcPageStory } = createKcPageStory({ pageId: "info.ftl" })

const meta = {
  title: "login/info.ftl",
  component: KcPageStory
} satisfies Meta<typeof KcPageStory>

export default meta

type Story = StoryObj<typeof meta>

/**
 * keycloakify's info.ftl mock sets `actionUri` and `client.baseUrl`, which an action
 * token opened from an email never has. Clearing them (an undefined override deletes the
 * key) is what lets these stories reach the home URL fallback, or show no link at all.
 */
const withNoClientSession = { actionUri: undefined, client: { baseUrl: undefined } }

export const Default: Story = {
  render: () => <KcPageStory />
}

/**
 * What confirming an email change actually looks like: the message and header
 * come from Keycloak's own `emailUpdated` / `emailUpdatedTitle`, and there is
 * no client session to go back to -- so this is the case the Back to MIT Learn
 * link exists for.
 */
export const EmailUpdated: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        ...withNoClientSession,
        messageHeader: "Email updated",
        message: {
          type: "success",
          summary: "The account email has been successfully updated to someone@example.com."
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "Email updated" })).toBeVisible()
    await expect(canvas.getByText("The account email has been successfully updated to someone@example.com.")).toBeVisible()
    await expect(canvas.getByRole("link", { name: "Back to MIT Learn" })).toHaveAttribute("href", "https://learn.mit.edu/")
  }
}

/** Keycloak knows where the reader came from, so its own link wins. */
export const WithAPageRedirect: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        message: { type: "success", summary: "Your account has been updated." },
        pageRedirectUri: "https://learn.mit.edu/dashboard"
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("link", { name: "Back to Application" })).toHaveAttribute("href", "https://learn.mit.edu/dashboard")
    await expect(canvas.queryByRole("link", { name: "Back to MIT Learn" })).toBeNull()
  }
}

/**
 * The realm has no `olCanonicalHomeUrl` set, so the provider hands over the
 * literal `"#"`. No link at all is better than one that goes nowhere.
 */
export const WithNoHomeUrlConfigured: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        ...withNoClientSession,
        messageHeader: "Email updated",
        message: {
          type: "success",
          summary: "The account email has been successfully updated to someone@example.com."
        },
        olSettings: { homeUrl: "#", termsOfServiceUrl: "https://learn.mit.edu/terms" }
      }}
    />
  ),
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByRole("heading", { name: "Email updated" })).toBeVisible()
    await expect(canvasElement.querySelector("#backToApplication")).toBeNull()
  }
}

/** Mid-sequence: the flow asks for no exit, so neither link is offered. */
export const WithSkipLink: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        message: { type: "info", summary: "Continue in the other window." },
        skipLink: true
      }}
    />
  ),
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByText("Continue in the other window.", { selector: "p" })).toBeVisible()
    await expect(canvasElement.querySelector("#backToApplication")).toBeNull()
  }
}
