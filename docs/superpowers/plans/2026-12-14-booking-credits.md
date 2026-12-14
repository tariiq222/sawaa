# Booking credit recovery implementation plan

**Goal** Restore compatible package discovery on current mobile screens.
**Spec** [Booking credit design](../specs/2026-12-14-booking-credits-design.md)
**Architecture** Reuse the account-scoped purchase query and the active practitioner quote. Keep routing and credit eligibility separate from the payment provider.
**Tech Stack** Expo Router, TypeScript, React Query, Jest.

## Global Constraints

No backend or payment-provider changes. Preserve the current booking flow and its partial loading. Use localized labels. Keep the changes local for review.

## Review Focus

- Reject a matching ID with a different frozen duration.
- Hide stale credit choices on an error or account change.
- Preserve appointment type and clinic context on return from sign-in.
- Do not repeat a booking from an uncertain or pending checkout.
- Do not delay showing appointments until the balance loads.

### Task 1: Balance on upcoming appointments

- [x] Add a screen regression for the first upcoming page and past tab in apps/mobile/app/(client)/(tabs)/__tests__/appointments-refresh.test.tsx. Expect the new balance assertion to fail.
- [x] Reuse PackageBalanceCard in the appointments header with independent refresh. Keep all booking tabs and in-flight request reuse.
- [x] Run pnpm --dir apps/mobile exec jest --runInBand appointments-refresh shared-home. Expect both suites to pass.

### Task 2: Match session credit against an appointment

- [x] Cover grouped, flexible and legacy credits in apps/mobile/lib/__tests__/package-balance.test.ts. Include depleted, unsupported, delivery and duration differences.
- [x] Implement matchingPackageCredits in apps/mobile/lib/package-balance.ts using the client package DTO and the exact quoted option. Integrate the result in PackageCreditHint and booking/confirm.tsx.
- [x] Check the signed-in display and empty states with mocked purchase data. Verify with pnpm --dir apps/mobile exec jest --runInBand package-balance confirm.test.tsx package-ui.

### Task 3: Direct reservation

- [x] Cover simultaneous credit and paid submissions, pending checkout, changed session, failed and uncertain responses in apps/mobile/features/booking/__tests__/credit-reservation.test.tsx.
- [x] Use the existing credit mutation and the review screen's shared submission lock. Keep the exact draft and verify the returned credit booking before routing.
- [x] Verify the direct action and existing paid flow with pnpm --dir apps/mobile exec jest --runInBand credit-reservation use-booking-payment confirm.test.tsx PackageCreditHint client-resource-invalidation.

### Task 4: Booking details, verification and history

- [x] Exercise time changes for both audiences, the full profile photo and its fallback, and the currency label with Jest. Test for a single simulated submission and the matching duration on the Arabic iOS simulator.

- [x] Recover the historical release summaries under docs/mobile-app/releases without importing private files.
- [x] Run the focused checks, pnpm --dir apps/mobile typecheck, lint, test --runInBand and git diff --check. Record results and unverified cases.
