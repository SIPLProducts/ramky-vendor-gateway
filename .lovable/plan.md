# Login Right-Panel Design Refresh

## Scope

Update only the `/auth` login presentation in `src/pages/Auth.tsx` and login-specific design tokens/styles in `src/index.css`.

Keep the left Ramky Group overview panel, its 58–60% / 40–42% desktop split, the complete uncropped artwork, existing sign-in logic, vendor-account handling, inactive-account handling, error messages, and Forgot Password dialog unchanged. No database, edge-function, route, or permission changes are needed.

## Right-panel design

- Replace the current **Welcome** heading with **Login**, followed by **Sign in to your account**, centered as in the reference.
- Use a centered, soft rounded authentication card with a subtle shadow and light background treatment similar to the attached design. Preserve comfortable spacing at desktop and mobile sizes.
- Present Email and Password as pale, rounded input cards with the user/email and lock icons inside. Keep accessible Email and Password labels associated with the inputs, while using the reference’s clean visual presentation rather than the current heavy standalone-label layout.
- Add the password visibility eye button with clear Show password / Hide password accessibility labels.
- Add a subtle Ramky accent line beneath each input card, with a visible keyboard-focus state and no reliance on color alone for errors.
- Place **Remember me** on the left and **Forgot password?** on the right in the same row. Remember me will remember only the email address for the next visit; it will never store the password or alter the existing secure session rules.
- Replace the blue button with a full-width **SIGN IN** button using a Ramky-inspired blue-to-green gradient, white lettering, subtle shadow, and a slightly deeper hover/focus treatment. Keep the existing loading state and disabled behavior.
- Add **Authorised RESL staff only** beneath the button as shown in the reference. Retain the existing copyright and support contact below the card in a quieter footer style.

## Styling implementation

- Define login-specific HSL tokens for the Ramky blue, green, input surface, accent line, and gradient in `src/index.css`; consume them through reusable login classes and existing semantic foreground/muted tokens.
- Do not introduce hardcoded `text-white`, `bg-black`, or other custom color classes in the component.
- Keep the rest of the application’s theme and the existing `.login-theme` isolation intact.
- Ensure responsive behavior: full-width form on small screens, no horizontal overflow, readable controls, and the left artwork remains hidden only where it is already hidden.

## Verification

- Check the page in the running browser at desktop and mobile widths against the attached reference: heading, input cards/icons, accent lines, Remember me/Forgot password row, gradient button, staff-only line, and footer.
- Verify password visibility, email-only Remember me behavior, validation errors, loading state, Forgot Password dialog, and successful sign-in navigation without changing authentication rules.
- Confirm keyboard focus, accessible names, contrast, and no page errors; review the latest build/typecheck result after the changes.
