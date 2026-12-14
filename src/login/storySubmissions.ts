/**
 * Stories render real <form>s posting to mock URLs. Submitting one would navigate the
 * story iframe away, and under vitest browser mode take the test page with it.
 * `.storybook/preview.ts` installs this listener before every story: it cancels the
 * navigation and records what the browser would have posted, so play functions can
 * assert on the field names and values Keycloak would receive.
 *
 * It does not see `HTMLFormElement.submit()`, which fires no submit event (Template's
 * "try another way" link uses it), so play functions must not trigger that path.
 */
export type Submission = {
  action: string | null
  fields: FormData
}

let submissions: Submission[] = []

export function captureSubmissions() {
  submissions = []

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    const form = event.target as HTMLFormElement
    submissions.push({
      action: form.getAttribute("action"),
      fields: new FormData(form, event.submitter)
    })
  }

  window.addEventListener("submit", onSubmit, { capture: true })

  return () => window.removeEventListener("submit", onSubmit, { capture: true })
}

export function getSubmissions(): readonly Submission[] {
  return submissions
}
