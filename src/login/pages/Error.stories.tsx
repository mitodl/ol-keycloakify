import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { createKcPageStory } from "../KcPageStory"

const { KcPageStory } = createKcPageStory({ pageId: "error.ftl" })

const meta = {
  title: "login/error.ftl",
  component: KcPageStory
} satisfies Meta<typeof KcPageStory>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: () => <KcPageStory />
}

export const WithAnotherMessage: Story = {
  render: () => (
    <KcPageStory
      kcContext={{
        message: { summary: "With another error message" },
        url: { loginRestartFlowUrl: "/mock-restart-flow" }
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "We are sorry..." })).toBeVisible()
    await expect(canvas.getByRole("alert")).toHaveTextContent("With another error message")
    await expect(canvas.getByRole("link", { name: "Click here" })).toHaveAttribute("href", "/mock-restart-flow")
  }
}
