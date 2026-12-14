import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { createKcPageStory } from "../KcPageStory"
import { getSubmissions } from "../storySubmissions"

const { KcPageStory } = createKcPageStory({ pageId: "login-username.ftl" })

const meta = {
  title: "login/login-username.ftl",
  component: KcPageStory
} satisfies Meta<typeof KcPageStory>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: () => <KcPageStory />,
  play: async ({ canvas, userEvent }) => {
    const email = await canvas.findByLabelText("Email")
    const next = canvas.getByRole("button", { name: "Next" })
    await expect(next).toBeDisabled()

    await userEvent.type(email, "not-an-email")
    await userEvent.tab()
    await expect(canvas.getByText("Invalid email address.")).toBeVisible()
    await expect(email).toHaveAttribute("aria-invalid", "true")
    await expect(next).toBeDisabled()

    await userEvent.clear(email)
    await userEvent.type(email, "user@example.com")
    await expect(canvas.queryByText("Invalid email address.")).toBeNull()
    await userEvent.click(next)

    const [submission] = getSubmissions()
    await expect(submission.fields.get("username")).toBe("user@example.com")
    await expect(next).toBeDisabled()
  }
}

export const WithEmailTypo: Story = {
  render: () => <KcPageStory />,
  play: async ({ canvas, userEvent }) => {
    const email = await canvas.findByLabelText("Email")
    await userEvent.type(email, "user@gmial.com")
    await userEvent.tab()

    await userEvent.click(await canvas.findByText("Did you mean: user@gmail.com?"))
    await expect(email).toHaveValue("user@gmail.com")
    await expect(canvas.queryByText(/Did you mean/)).toBeNull()
  }
}

export const WithEmailAsUsername: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        realm: {
          loginWithEmailAllowed: true,
          registrationEmailAsUsername: true
        }
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByLabelText("Email"), "new.user@example.com")
    await userEvent.click(canvas.getByRole("button", { name: "Next" }))

    await expect(getSubmissions()[0].fields.get("username")).toBe("new.user@example.com")
    // Register reads this back to prefill its email field when the address has no account.
    await expect(sessionStorage.getItem("email")).toBe("new.user@example.com")
  }
}

export const WithErrorMessage: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        message: {
          summary: "Your sign in attempt timed out. Sign in will start from the beginning.",
          type: "error"
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Your sign in attempt timed out.")
  }
}

export const WithUsernameError: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        login: { username: "nobody@example.com" },
        message: {
          summary: "We do not have an account for that email on record.",
          type: "error"
        },
        messagesPerField: {
          existsError: (field: string) => field === "username",
          get: (field: string) => (field === "username" ? "We do not have an account for that email on record." : "")
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    const email = await canvas.findByLabelText("Email")
    await expect(email).toHaveValue("nobody@example.com")
    await expect(email).toHaveAttribute("aria-invalid", "true")
    await expect(canvas.getAllByText("We do not have an account for that email on record.")).toHaveLength(1)
    await expect(canvas.queryByRole("alert")).toBeNull()
  }
}

export const WithSocialProviders: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        social: {
          displayInfo: true,
          providers: [
            {
              displayName: "Okta test",
              providerId: "saml",
              loginUrl: "/realms/olapps/broker/okta-test/login?client_id=ol-mitlearn-client&tab_id=-ObQDXtAv0M&client_data=***",
              iconClasses: "",
              alias: "okta-test"
            },
            {
              displayName: "Fake Touchstone",
              providerId: "saml",
              loginUrl: "/realms/olapps/broker/fake-touchstone/login?client_id=ol-mitlearn-client&tab_id=-ObQDXtAv0M&client_data=***",
              iconClasses: "",
              alias: "fake-touchstone"
            },
            {
              displayName: "Use Touchstone@MIT",
              providerId: "saml",
              loginUrl: "/realms/olapps/broker/touchstone-idp/login?client_id=ol-mitlearn-client&tab_id=-ObQDXtAv0M&client_data=***",
              iconClasses: "",
              alias: "touchstone-idp"
            }
          ]
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    for (const name of ["Okta test", "Fake Touchstone", "Use Touchstone@MIT"]) {
      await expect(await canvas.findByRole("link", { name: new RegExp(name) })).toBeVisible()
    }
    await expect(canvas.getByRole("link", { name: /Use Touchstone@MIT/ })).toHaveAttribute(
      "href",
      expect.stringContaining("/broker/touchstone-idp/login")
    )
  }
}

export const WithTryAnotherWayLink: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        auth: {
          showTryAnotherWayLink: true
        }
      }}
    />
  ),
  // Not clicked: the link submits its form with HTMLFormElement.submit(), which would
  // navigate the story frame away.
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("link", { name: "Try Another Way" })).toBeVisible()
  }
}
