import type { Preview } from "@storybook/react-vite"
import { captureSubmissions } from "../src/login/storySubmissions"

const preview: Preview = {
  beforeEach: () => {
    // LoginUsername stores the submitted email here for Register's email field to
    // prefill, and every story file shares one origin under vitest browser mode.
    sessionStorage.clear()
    return captureSubmissions()
  },
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i
      }
    },

    a11y: {
      // 'todo' - show a11y violations in the test UI only
      // 'error' - fail CI on a11y violations
      // 'off' - skip a11y checks entirely
      test: "error"
    }
  }
}

export default preview
