# Circular Login Right-Panel Design

## Goal
Match the attached design’s prominent circular login surface and soft depth while retaining the existing login text, Ramky blue-to-green button, and all working behavior.

## Confirmed current state
The right panel currently uses a rounded rectangular white card. A faint radial circle sits behind it, so the form itself does not look circular like the attachment.

## Visual changes
1. Replace the visible rectangular card treatment with a clearly defined, pale-grey circular surface surrounding the heading, form and support footer area. Use a soft outer shadow and subtle surrounding glow like the reference; remove the rectangular border and white-card shadow.
2. Center the login content within the circle, with balanced space above the heading and below the form. Keep the content narrower than the circle so its curved silhouette remains visible on both sides.
3. Retain the pale-blue input surfaces, existing icons and labels. Refine their rounded corners, accent underlines and spacing to resemble the attachment.
4. Keep the Sign In button blue-to-green as requested, with a smooth gradient and soft colored shadow. Preserve the existing button text and loading state.
5. Preserve Welcome, Sign in to your account, Email, Password, Sign In, Forgot password?, copyright and support contact exactly. Do not add Remember me, a password-eye control, or Authorised RESL staff only.
6. Keep the left Ramky Group overview graphic and existing desktop split unchanged. Scale and center the circle within the right panel rather than enlarging it over the branding image. On narrow screens, keep its circular outline visible without compressing the form or causing horizontal scrolling; allow vertical scrolling when needed.

## Technical scope
- Presentation-only changes in `src/pages/Auth.tsx` and login-scoped styles in `src/index.css`.
- Use a centered, explicitly sized circular decorative surface behind a transparent content container, not a fixed-height circular form that can clip validation messages.
- Define pale-grey circle and shadow colors through login-specific HSL tokens. Keep all styles isolated under `.login-theme`.
- Keep the circle non-interactive and behind the form. Preserve readable contrast and visible keyboard focus.
- No changes to sign-in logic, validation, sessions, routes, permissions, stored data or server functions.

## Verification
- Compare the running page with the reference at the user’s current desktop size, a larger desktop, and mobile.
- Confirm the circle is clearly visible, centered and not hidden behind a rectangular card; verify the left graphic remains unchanged.
- Check all existing labels and footer text are unchanged, the blue-to-green button remains readable, and the layout has no clipping or horizontal overflow.
- Exercise input validation, keyboard focus, loading presentation and Forgot password opening/closing. Check sign-in behavior using an authorized test session if available; otherwise report that successful sign-in was not exercised.
- Read the latest build result and check browser errors before completion.
