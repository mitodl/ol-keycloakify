import type { StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { createKcPageStory } from "../KcPageStory"
import { getSubmissions } from "../storySubmissions"

const { KcPageStory } = createKcPageStory({ pageId: "login.ftl" })

const meta = {
  title: "login/login.ftl",
  component: KcPageStory
}

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: () => <KcPageStory />,
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Enter your email to start." })).toBeVisible()
    await expect(canvas.getByRole("link", { name: "Reset password?" })).toBeVisible()

    await userEvent.type(canvas.getByLabelText("Email"), "user@example.com")
    await userEvent.type(canvas.getByLabelText("Password"), "hunter22")
    const submit = canvas.getByRole("button", { name: "Next" })
    await userEvent.click(submit)

    const [submission] = getSubmissions()
    await expect(submission.fields.get("username")).toBe("user@example.com")
    await expect(submission.fields.get("password")).toBe("hunter22")
    // Disabled after the first click so a double click cannot post the form twice.
    await expect(submit).toBeDisabled()
  }
}

export const WithGreeting: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        olSettings: {
          homeUrl: "https://learn.mit.edu/"
        },
        loginAttempt: {
          userFullname: "First Last"
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "Hello, First Last!" })).toBeVisible()
  }
}

export const WithNeedsPassword: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        realm: { resetPasswordAllowed: true },
        url: { loginResetCredentialsUrl: "/mock-reset-credentials" },
        loginAttempt: {
          userFullname: "First Last",
          needsPassword: true
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Password required.")).toBeVisible()
    await expect(canvas.getByRole("link", { name: "Create Password" })).toHaveAttribute("href", "/mock-reset-credentials")
    await expect(canvas.queryByLabelText("Password")).toBeNull()
  }
}

export const WithNeedsPasswordNoReset: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        realm: { resetPasswordAllowed: false },
        loginAttempt: {
          userFullname: "First Last",
          needsPassword: true
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(/Unable to log you in/)).toBeVisible()
    await expect(canvas.queryByRole("link", { name: "Create Password" })).toBeNull()
  }
}

export const WithInvalidCredential: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        login: {
          username: "johndoe"
        },
        messagesPerField: {
          // NOTE: The other functions of messagesPerField are derived from get() and
          // existsError() so they are the only ones that need to mock.
          existsError: (fieldName: string, ...otherFieldNames: string[]) => {
            const fieldNames = [fieldName, ...otherFieldNames]
            return fieldNames.includes("username") || fieldNames.includes("password")
          },
          get: (fieldName: string) => {
            if (fieldName === "username" || fieldName === "password") {
              return "The password you have entered is incorrect. Please try again or select Reset Password below."
            }
            return ""
          }
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    const username = await canvas.findByLabelText("Email")
    await expect(username).toHaveValue("johndoe")
    await expect(username).toHaveAttribute("aria-invalid", "true")
    await expect(canvas.getByLabelText("Password")).toHaveAttribute("aria-invalid", "true")
    // The mock attaches the error to both fields, so it shows under each.
    await expect(canvas.getAllByText(/The password you have entered is incorrect/)).toHaveLength(2)
  }
}

export const WithoutRegistration: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        realm: { registrationAllowed: false }
      }}
    />
  )
}

export const WithoutRememberMe: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        realm: { rememberMe: false }
      }}
    />
  )
}

export const WithoutPasswordReset: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        realm: { resetPasswordAllowed: false }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByLabelText("Password")).toBeVisible()
    await expect(canvas.queryByRole("link", { name: "Reset password?" })).toBeNull()
  }
}

export const WithEmailAsUsername: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        realm: { loginWithEmailAllowed: false }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByLabelText("Username")).toBeVisible()
  }
}

export const WithPresetUsername: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        login: { username: "max.mustermann@mail.com" }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByLabelText("Email")).toHaveValue("max.mustermann@mail.com")
  }
}

export const WithUsernameHidden: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        usernameHidden: true,
        loginAttempt: {
          userFullname: "First Last"
        }
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByLabelText("Password"), "hunter22")
    await expect(canvas.queryByLabelText("Email")).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Next" }))

    const [submission] = getSubmissions()
    await expect(submission.fields.has("username")).toBe(false)
    await expect(submission.fields.get("password")).toBe("hunter22")
  }
}

export const WithUsernameHiddenPasswordError: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        usernameHidden: true,
        loginAttempt: {
          userFullname: "First Last"
        },
        message: {
          summary: "The password you have entered is incorrect. Please try again or select Reset Password below.",
          type: "error"
        },
        messagesPerField: {
          existsError: (field: string) => field === "password",
          get: (field: string) =>
            field === "password" ? "The password you have entered is incorrect. Please try again or select Reset Password below." : ""
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByLabelText("Password")).toHaveAttribute("aria-invalid", "true")
    // The page-level alert is suppressed when the field carries the error, so it shows once.
    await expect(canvas.getAllByText(/The password you have entered is incorrect/)).toHaveLength(1)
    await expect(canvas.queryByRole("alert")).toBeNull()
  }
}

export const WithImmutablePresetUsername: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        auth: {
          attemptedUsername: "max.mustermann@mail.com",
          showUsername: true
        },
        usernameHidden: true,
        message: {
          type: "info",
          summary: "Please re-authenticate to continue"
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Please re-authenticate to continue")
    await expect(canvas.queryByLabelText("Email")).toBeNull()
  }
}

export const WithoutPasswordField: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        realm: { password: false }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading")).toBeVisible()
    await expect(canvas.queryByRole("textbox")).toBeNull()
    await expect(canvas.queryByRole("button", { name: "Next" })).toBeNull()
  }
}

export const WithErrorMessage: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        message: {
          summary: "The time allotted for the connection has elapsed.<br/>The login process will restart from the beginning.",
          type: "error"
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("alert")).toHaveTextContent("The time allotted for the connection has elapsed.")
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
              displayName: "Use Touchstone@MIT",
              providerId: "saml",
              loginUrl: "/realms/olapps/broker/touchstone-idp/login?client_id=ol-mitlearn-client&tab_id=-ObQDXtAv0M&client_data=***",
              iconClasses: "",
              alias: "touchstone-idp"
            },
            {
              loginUrl: "google",
              alias: "google",
              providerId: "google",
              displayName: "Google",
              iconClasses: "fa fa-google"
            },
            {
              loginUrl: "microsoft",
              alias: "microsoft",
              providerId: "microsoft",
              displayName: "Microsoft",
              iconClasses: "fa fa-windows"
            },
            {
              loginUrl: "facebook",
              alias: "facebook",
              providerId: "facebook",
              displayName: "Facebook",
              iconClasses: "fa fa-facebook"
            },
            {
              loginUrl: "instagram",
              alias: "instagram",
              providerId: "instagram",
              displayName: "Instagram",
              iconClasses: "fa fa-instagram"
            },
            {
              loginUrl: "twitter",
              alias: "twitter",
              providerId: "twitter",
              displayName: "Twitter",
              iconClasses: "fa fa-twitter"
            },
            {
              loginUrl: "linkedin",
              alias: "linkedin",
              providerId: "linkedin",
              displayName: "LinkedIn",
              iconClasses: "fa fa-linkedin"
            },
            {
              loginUrl: "stackoverflow",
              alias: "stackoverflow",
              providerId: "stackoverflow",
              displayName: "Stackoverflow",
              iconClasses: "fa fa-stack-overflow"
            },
            {
              loginUrl: "github",
              alias: "github",
              providerId: "github",
              displayName: "Github",
              iconClasses: "fa fa-github"
            },
            {
              loginUrl: "gitlab",
              alias: "gitlab",
              providerId: "gitlab",
              displayName: "Gitlab",
              iconClasses: "fa fa-gitlab"
            },
            {
              loginUrl: "bitbucket",
              alias: "bitbucket",
              providerId: "bitbucket",
              displayName: "Bitbucket",
              iconClasses: "fa fa-bitbucket"
            },
            {
              loginUrl: "paypal",
              alias: "paypal",
              providerId: "paypal",
              displayName: "PayPal",
              iconClasses: "fa fa-paypal"
            },
            {
              loginUrl: "openshift",
              alias: "openshift",
              providerId: "openshift",
              displayName: "OpenShift",
              iconClasses: "fa fa-cloud"
            }
          ]
        }
      }}
    />
  )
}

export const WithOneSocialProvider: Story = {
  render: args => (
    <KcPageStory
      {...args}
      kcContext={{
        social: {
          displayInfo: true,
          providers: [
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
    const touchstone = await canvas.findByRole("link", { name: /Use Touchstone@MIT/ })
    await expect(touchstone).toHaveAttribute("href", expect.stringContaining("/broker/touchstone-idp/login"))
    await expect(canvas.getByRole("img", { name: "MIT Logo" })).toBeVisible()
  }
}

export const WithTwoSocialProviders: Story = {
  render: args => (
    <KcPageStory
      {...args}
      kcContext={{
        social: {
          displayInfo: true,
          providers: [
            {
              displayName: "Use Touchstone@MIT",
              providerId: "saml",
              loginUrl: "/realms/olapps/broker/touchstone-idp/login?client_id=ol-mitlearn-client&tab_id=-ObQDXtAv0M&client_data=***",
              iconClasses: "",
              alias: "touchstone-idp"
            },
            {
              loginUrl: "google",
              alias: "google",
              providerId: "google",
              displayName: "Google",
              iconClasses: "fa fa-google"
            }
          ]
        }
      }}
    />
  )
}

export const WithNoSocialProviders: Story = {
  render: args => (
    <KcPageStory
      {...args}
      kcContext={{
        social: {
          displayInfo: true,
          providers: []
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByLabelText("Password")).toBeVisible()
    // No "or" separator without a provider below it.
    await expect(canvas.queryByText("or")).toBeNull()
  }
}

export const WithSocialProvidersAndWithoutRememberMe: Story = {
  render: args => (
    <KcPageStory
      {...args}
      kcContext={{
        social: {
          displayInfo: true,
          providers: [
            {
              loginUrl: "google",
              alias: "google",
              providerId: "google",
              displayName: "Google",
              iconClasses: "fa fa-google"
            }
          ]
        },
        realm: { rememberMe: false }
      }}
    />
  )
}
