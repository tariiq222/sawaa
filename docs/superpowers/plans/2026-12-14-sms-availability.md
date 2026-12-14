# SMS availability implementation plan

Run inline using executing-plans. Use the approved scope in [the design](../specs/2026-12-14-sms-availability-design.md).

## Global Constraints

NestJS and Jest on Node 26. Keep authentication guards, token rules, API shapes, provider credentials, payment logic and migrations unchanged. Local changes only.

## Review Focus

- A known and an unknown phone must yield the same 503 when SMS is unavailable.
- Do not create a new signup, OTP, reservation or cooldown before that check.
- A resend must preserve the previous pending challenge.
- Email and configured SMS must retain their existing behavior.
- Avoid leaking account identifiers or raw provider errors.

### Task 1: Reject unavailable SMS before any identity operation

- [ ] Add missing-provider tests across the OTP request handlers in apps/backend/src/modules/identity and the adapter under comms/notification-channel. Expect 503 and no side effects.
- [ ] Run the focused Jest suites and confirm the existing implementation fails.
- [ ] Add assertSmsAvailable() to the shared notification channel registry and delivery helpers, delegate to the SMS adapter and check before lookup, reservation and code generation in each SMS path. Reject disabled direct delivery too.
- [ ] Verify the focused Jest tests, configured test doubles, type checks, backend tests and isolated premerge journey. Review the diff separately before handoff.

### Task 2: Preserve confirmation regression coverage

- [ ] Exercise all ten booking states against all seven payment outcomes in apps/website/features/booking/reconcile-policy.test.ts. Preserve the newer reconcile and refund rules.
- [ ] Run the website suite and types, confirming pending late payments stay unconfirmed. Do not change payment behavior.

### Task 3: Display an unavailable code request in the existing UI

- [ ] Cover dashboard login with and without a password and mobile password recovery in both locales. Expect a delivery alert and no false progression after HTTP 503.
- [ ] Map the error only for code requests. Keep other authentication failures and authorization paths intact.
- [ ] Run dashboard and mobile tests, types, lint and locale checks before handoff.
