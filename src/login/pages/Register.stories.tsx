import type { Meta, StoryObj } from "@storybook/react-vite"
import type { Attribute } from "keycloakify/login"
import { expect, waitFor } from "storybook/test"
import { createKcPageStory } from "../KcPageStory"
import { getSubmissions } from "../storySubmissions"

const { KcPageStory } = createKcPageStory({ pageId: "register.ftl" })

const meta = {
  title: "login/register.ftl",
  component: KcPageStory
} satisfies Meta<typeof KcPageStory>

export default meta

type Story = StoryObj<typeof meta>

type PlayContext = Parameters<NonNullable<Story["play"]>>[0]

async function fillValidForm({ canvas, userEvent }: PlayContext, email: string) {
  await userEvent.type(await canvas.findByLabelText("Username"), "newuser")
  await userEvent.type(canvas.getByLabelText("Email"), email)
  await userEvent.type(canvas.getByLabelText("First name"), "New")
  await userEvent.type(canvas.getByLabelText("Last name"), "User")
  await userEvent.type(canvas.getByLabelText("Password"), "correct horse")
  await userEvent.type(canvas.getByLabelText("Confirm password"), "correct horse")
  // Blur the last field so its validation settles before asserting on the button.
  await userEvent.tab()
}

export const Default: Story = {
  render: () => <KcPageStory kcContext={{ url: { registrationAction: "/mock-registration-action" } }} />,
  play: async context => {
    const { canvas, userEvent } = context
    await expect(await canvas.findByRole("heading", { name: "Join MIT Learn for free" })).toBeVisible()
    // One in the legal agreement above the form, one in the footer.
    for (const link of canvas.getAllByRole("link", { name: "Terms of Service" })) {
      await expect(link).toHaveAttribute("href", "https://learn.mit.edu/terms")
    }
    const signUp = canvas.getByRole("button", { name: "Sign Up" })
    await expect(signUp).toBeDisabled()

    await fillValidForm(context, "new.user@example.com")
    await expect(signUp).toBeEnabled()
    await userEvent.click(signUp)

    const [submission] = getSubmissions()
    await expect(submission.action).toBe("/mock-registration-action")
    await expect(Object.fromEntries(submission.fields)).toEqual(
      expect.objectContaining({
        username: "newuser",
        email: "new.user@example.com",
        firstName: "New",
        lastName: "User",
        password: "correct horse",
        "password-confirm": "correct horse"
      })
    )
  }
}

/** Addresses at an SSO organization must sign in through their identity provider instead. */
export const WithOrgEmail: Story = {
  render: () => <KcPageStory />,
  play: async context => {
    const { canvas } = context
    await fillValidForm(context, "someone@mit.edu")
    await expect(canvas.getByText("Please return to login to be directed to your identity provider.")).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Sign Up" })).toBeDisabled()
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
  }
}

/** login-username.ftl stores the address it was given when there was no account for it. */
export const WithEmailFromLogin: Story = {
  beforeEach: () => {
    sessionStorage.setItem("email", "from.login@example.com")
  },
  render: () => <KcPageStory />,
  play: async ({ canvas }) => {
    // The prefill is dispatched from an effect after the first render.
    const email = await canvas.findByLabelText("Email")
    await waitFor(() => expect(email).toHaveValue("from.login@example.com"))
  }
}

/**
 * The form can arrive with an address already filled in (update-email.ftl renders the same
 * fields with the user's current one), and the prefill must not replace it.
 */
export const WithEmailFromLoginAndExistingValue: Story = {
  beforeEach: () => {
    sessionStorage.setItem("email", "from.login@example.com")
  },
  render: () => <KcPageStory kcContext={{ profile: { attributesByName: { email: { value: "existing@example.com" } } } }} />,
  play: async ({ canvas, userEvent }) => {
    const email = await canvas.findByLabelText("Email")
    // Another field's update re-reads form state, which is when a lost prefill used to surface.
    await userEvent.type(canvas.getByLabelText("First name"), "New")
    await expect(email).toHaveValue("existing@example.com")
  }
}

export const WithEmailAlreadyExists: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        profile: {
          attributesByName: {
            username: {
              value: "johndoe"
            },
            email: {
              value: "jhon.doe@gmail.com"
            },
            firstName: {
              value: "John"
            },
            lastName: {
              value: "Doe"
            }
          }
        },
        messagesPerField: {
          // NOTE: The other functions of messagesPerField are derived from get() and
          // existsError() so they are the only ones that need to mock.
          existsError: (fieldName: string, ...otherFieldNames: string[]) => [fieldName, ...otherFieldNames].includes("email"),
          get: (fieldName: string) => (fieldName === "email" ? "Email already exists." : undefined)
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    const email = await canvas.findByLabelText("Email")
    await expect(email).toHaveValue("jhon.doe@gmail.com")
    await expect(email).toHaveAttribute("aria-invalid", "true")
    await expect(canvas.getByText("Email already exists.")).toBeVisible()
    await expect(canvas.getByLabelText("First name")).toHaveValue("John")
  }
}

export const WithRestrictedToMITEmail: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        profile: {
          attributesByName: {
            email: {
              validators: {
                pattern: {
                  pattern: "^[^@]+@([^.]+\\.)*((mit\\.edu)|(berkeley\\.edu))$",
                  "error-message": "${profile.attributes.email.pattern.error}"
                }
              },
              annotations: {
                inputHelperTextBefore: "${profile.attributes.email.inputHelperTextBefore}"
              }
            }
          }
        },
        "x-keycloakify": {
          messages: {
            "profile.attributes.email.inputHelperTextBefore": "Please use your MIT email.",
            "profile.attributes.email.pattern.error": "This is not an MIT (<strong>@mit.edu</strong>) email."
          }
        }
      }}
    />
  )
}

export const WithFavoritePet: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        profile: {
          attributesByName: {
            favoritePet: {
              name: "favorite-pet",
              displayName: "${profile.attributes.favoritePet}",
              validators: {
                options: {
                  options: ["cat", "dog", "fish"]
                }
              },
              annotations: {
                inputOptionLabelsI18nPrefix: "profile.attributes.favoritePet.options"
              },
              required: false,
              readOnly: false
            } satisfies Attribute
          }
        },
        "x-keycloakify": {
          messages: {
            "profile.attributes.favoritePet": "Favorite Pet",
            "profile.attributes.favoritePet.options.cat": "Fluffy Cat",
            "profile.attributes.favoritePet.options.dog": "Loyal Dog",
            "profile.attributes.favoritePet.options.fish": "Peaceful Fish"
          }
        }
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    const select = await canvas.findByRole("combobox", { name: "Favorite Pet" })
    await expect(canvas.getByRole("option", { name: "Loyal Dog" })).toHaveValue("dog")
    await userEvent.selectOptions(select, "dog")
    await expect(select).toHaveValue("dog")
  }
}

export const WithTextarea: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        profile: {
          attributesByName: {
            bio: {
              name: "bio",
              displayName: "${profile.attributes.bio}",
              validators: {},
              annotations: {
                inputType: "textarea"
              },
              required: false,
              readOnly: false
            } satisfies Attribute
          }
        },
        "x-keycloakify": {
          messages: {
            "profile.attributes.bio": "About you"
          }
        }
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    const textarea = await canvas.findByRole("textbox", { name: "About you" })
    await expect(textarea.tagName).toBe("TEXTAREA")
    await userEvent.type(textarea, "Learner")
    await expect(textarea).toHaveValue("Learner")
  }
}

const nicknames = {
  name: "nicknames",
  displayName: "${profile.attributes.nicknames}",
  validators: {},
  annotations: {},
  multivalued: true,
  required: false,
  readOnly: false
} satisfies Attribute

/** An invalid value of a multivalued attribute marks only its own input. */
export const WithMultivaluedValueError: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        profile: {
          attributesByName: {
            nicknames: {
              ...nicknames,
              validators: { length: { max: "3", "ignore.empty.value": true } },
              values: ["Ace", "Beatrice"]
            }
          }
        },
        "x-keycloakify": {
          messages: {
            "profile.attributes.nicknames": "Nicknames"
          }
        }
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    const [first, second] = await canvas.findAllByRole("textbox", { name: "Nicknames" })
    await userEvent.click(second)
    await userEvent.tab()
    await waitFor(() => expect(second).toHaveAttribute("aria-invalid", "true"))
    await expect(first).toHaveAttribute("aria-invalid", "false")
  }
}

/** A server error on a multivalued attribute has no fieldIndex and marks every value. */
export const WithMultivaluedServerError: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        profile: {
          attributesByName: {
            nicknames: { ...nicknames, values: ["Ace", "Bee"] }
          }
        },
        messagesPerField: {
          existsError: (fieldName: string) => fieldName === "nicknames",
          get: (fieldName: string) => (fieldName === "nicknames" ? "Nicknames are not allowed." : undefined)
        },
        "x-keycloakify": {
          messages: {
            "profile.attributes.nicknames": "Nicknames"
          }
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Nicknames are not allowed.")).toBeVisible()
    const inputs = canvas.getAllByRole("textbox", { name: "Nicknames" })
    await expect(inputs).toHaveLength(2)
    for (const input of inputs) {
      await expect(input).toHaveAttribute("aria-invalid", "true")
    }
  }
}

export const WithNewsletter: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        profile: {
          attributesByName: {
            newsletter: {
              name: "newsletter",
              displayName: "Sign up to the newsletter",
              validators: {
                options: {
                  options: ["yes"]
                }
              },
              annotations: {
                inputOptionLabels: {
                  yes: "I want my email inbox filled with spam"
                },
                inputType: "multiselect-checkboxes"
              },
              required: false,
              readOnly: false
            } satisfies Attribute
          }
        }
      }}
    />
  )
}

export const WithEmailAsUsername: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        realm: {
          registrationEmailAsUsername: true
        },
        profile: {
          attributesByName: {
            username: undefined
          }
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByLabelText("Email")).toBeVisible()
    await expect(canvas.queryByLabelText("Username")).toBeNull()
  }
}

export const WithRecaptcha: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        scripts: ["https://www.google.com/recaptcha/api.js?hl=en"],
        recaptchaRequired: true,
        recaptchaSiteKey: "6LfQHvApAAAAAE73SYTd5vS0lB1Xr7zdiQ-6iBVa"
      }}
    />
  )
}

export const WithRecaptchaFrench: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        locale: {
          currentLanguageTag: "fr"
        },
        scripts: ["https://www.google.com/recaptcha/api.js?hl=fr"],
        recaptchaRequired: true,
        recaptchaSiteKey: "6LfQHvApAAAAAE73SYTd5vS0lB1Xr7zdiQ-6iBVa"
      }}
    />
  )
}

export const WithPasswordMinLength8: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        passwordPolicies: {
          length: 8
        }
      }}
    />
  )
}

export const WithTermsAcceptance: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        termsAcceptanceRequired: true,
        "x-keycloakify": {
          messages: {
            termsText: "<a href='https://example.com/terms'>Service Terms of Use</a>"
          }
        }
      }}
    />
  ),
  play: async context => {
    const { canvas, userEvent } = context
    await fillValidForm(context, "new.user@example.com")
    const signUp = canvas.getByRole("button", { name: "Sign Up" })
    await expect(signUp).toBeDisabled()

    await userEvent.click(canvas.getByRole("checkbox", { name: "I agree to the terms and conditions" }))
    await expect(signUp).toBeEnabled()
    await userEvent.click(signUp)
    await expect(getSubmissions()[0].fields.get("termsAccepted")).toBe("on")
  }
}
export const WithTermsNotAccepted: Story = {
  render: args => (
    <KcPageStory
      {...args}
      kcContext={{
        termsAcceptanceRequired: true,
        messagesPerField: {
          existsError: (fieldName: string) => fieldName === "termsAccepted",
          get: (fieldName: string) => (fieldName === "termsAccepted" ? "You must accept the terms." : undefined)
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("You must accept the terms.")).toBeVisible()
    await expect(canvas.getByRole("checkbox", { name: "I agree to the terms and conditions" })).toHaveAttribute("aria-invalid", "true")
  }
}
export const WithFieldErrors: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        profile: {
          attributesByName: {
            username: { value: "" },
            email: { value: "invalid-email" }
          }
        },
        messagesPerField: {
          existsError: (fieldName: string) => ["username", "email"].includes(fieldName),
          get: (fieldName: string) => {
            if (fieldName === "username") return "Username is required."
            if (fieldName === "email") return "Invalid email format."
          }
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Username is required.")).toBeVisible()
    await expect(canvas.getByText("Invalid email format.")).toBeVisible()
    await expect(canvas.getByLabelText("Username")).toHaveAttribute("aria-invalid", "true")
    await expect(canvas.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true")
    await expect(canvas.getByRole("button", { name: "Sign Up" })).toBeDisabled()
  }
}
export const WithReadOnlyFields: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        profile: {
          attributesByName: {
            username: { value: "johndoe", readOnly: true },
            email: { value: "jhon.doe@gmail.com", readOnly: false }
          }
        }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByLabelText("Username")).toBeDisabled()
    await expect(canvas.getByLabelText("Email")).toBeEnabled()
  }
}
export const WithAutoGeneratedUsername: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        profile: {
          attributesByName: {
            username: { value: "autogenerated_username" }
          }
        }
      }}
    />
  )
}
