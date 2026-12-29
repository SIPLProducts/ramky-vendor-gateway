# Login Right-Panel Visual Refresh

## Scope

Make a presentation-only update to the `/auth` right panel in `src/pages/Auth.tsx` and login-specific styles/tokens in `src/index.css`.

Keep every existing label, name, message, and behavior unchanged, including **Welcome**, **Sign in to your account**, **Email**, **Password**, **Sign In**, **Signing in...**, **Forgot password?**, the copyright line, and the support contact. Do not add Remember me, a staff-only message, new authentication behavior, or new form controls.

Keep the left Ramky Group overview panel, its 58–60% / 40–42% desktop split, and the complete uncropped artwork unchanged. No database, edge-function, route, or permission changes are needed.

## Visual changes

- Refine the right panel into a centered, soft rounded card with a subtle shadow and light background treatment inspired by the attached reference.
- Style the existing Email and Password fields as pale rounded input cards, retaining their current labels and Mail/Lock icons.
- Add a subtle Ramky accent underline beneath each input card and a clear keyboard-focus treatment.
- Restyle the existing **Sign In** button as a full-width Ramky-inspired blue-to-green gradient with readable light lettering, a subtle shadow, and a deeper hover/focus state. Keep its current text, loading state, and disabled behavior.
- Improve spacing, alignment, typography, and responsive behavior while retaining the existing error/success alerts and Forgot Password dialog.
- Keep the existing footer content unchanged, only refining its visual hierarchy.

## Styling implementation

- Define login-specific HSL tokens for the Ramky blue, green, input surface, accent line, and gradient in `src/index.css`; consume them through reusable login classes and existing semantic foreground/muted tokens.
- Do not introduce hardcoded `text-white`, `bg-black`, or other custom color classes in the component.
- Keep the rest of the application’s theme and the existing `.login-theme` isolation intact.
- Ensure small-screen layouts remain full-width and readable without horizontal overflow.

## Verification

- Compare the running `/auth` page with the attached reference at desktop and mobile widths, while confirming that all existing text remains unchanged.
- Exercise email/password validation, loading state, Forgot Password dialog, and successful sign-in navigation to confirm the visual work did not change behavior.
- Check keyboard focus, accessible names, contrast, and page errors; review the latest build/typecheck result after the changes.
