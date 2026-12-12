# Mobile visual redesign "Template 6: bento + glass" - 2026-12-12

## Change

The owner approved the visual direction "Template 6: bento + glass" on 2026-12-12. It supersedes the 2026-09-30 decision "solid cards, glass only on the bottom bar", which is recorded in `apps/mobile/DESIGN_SYSTEM.md`.

The redesign is delivered in four milestones. This record covers milestones 1 to 4. All four are implemented locally.

## Status

All milestones are implemented on `feat/mobile-t6-redesign`. On the owner's words the branch was pushed and one PR into `develop` was opened on 2026-12-12. It is not merged or deployed, and no store build was made.

Milestone 1 of 4 is complete: foundations, shared components and the floating tab bar.

Milestone 2 of 4 is done locally: the client and guest home, and the booking service, time and confirm steps.

Milestone 3 of 4 is done locally: payment screens (style pass), client and guest tabs, directory, packages and groups, appointment detail and notifications, and auth screens.

Milestone 4 of 4 is done locally: the practitioner area.

All milestones are implemented locally. On 2026-12-12 the owner signed off the home-screen and tab-bar behaviour changes listed under "Whole-branch review fixes" with the word «أعتمدها», and then asked in words to push the branch and open one PR into `develop` («ارفع وافتح PR»). Merge, staging deployment and any store build remain unauthorized.

Screens not yet checked on a device: the logged-in client screens and the whole practitioner area (see Not verified). Packages and groups confirm screens were not moved to `BookingScreenFrame`.

## Scope

### Milestone 1

- Milestone 1 commits: `1746c9ff7` (design foundations) and `976902e41` (shared components and floating tab bar).
- `1746c9ff7`: tokens, glass recipes for light and dark with opaque fallbacks, the `GlassSurface` recipe and live props, an Android blur target context, and the ambient background.
- `976902e41`: shared components restyled. New `Tile`, `PhotoTile`, `IconButton` and `StepIndicator`. Tinted-glass primary button. Frosted floating action sheet. A custom `FloatingTabBar` replaces the system `NativeTabs` chrome in the client, employee and guest tab layouts. New `useTabBarInset` hook.
- Presentation only. No route, guard, booking, payment, service or API changes. No new dependencies.

### Milestone 2

- Milestone 2 commits: `56338062c` (client and guest home rebuilt as the bento layout) and `196233b18` (booking service, time and confirm steps restyled).
- `56338062c`, home: `app/(client)/(tabs)/home.tsx` is shared by the client and the guest. It has a header with the logo, a greeting and a glass icon button. The next-appointment tile is deep teal and has a no-appointment variant, a loading state and an error state. The guest sign-in tile takes the same slot. The mint "new appointment" tile goes to `/(client)/clinics` for a client and to `/public-list/clinics` for a guest. A clinic photo grid shows name chips; it uses the clinic image when one exists, otherwise bundled photos in turn. The practitioners tile shows the practitioner's own photo or initials. The cards carousel, package balance, packages, groups and assessments stay as solid tiles. Scroll content is padded with `useTabBarInset`.
- `56338062c`, photos: 7 webp files from the website images are bundled under `apps/mobile/assets/photos`, 39 KB to 189 KB each, with a typed registry `sawaaPhotos`.
- `56338062c`, `PhotoTile`: bundled images now fill the tile (explicit 100% width and height), and the name chip keeps its content height.
- `196233b18`, booking steps: the service, time (`[serviceId]` and the legacy schedule route) and confirm steps use a `StepIndicator` with three labels. The practitioner step has a photo tile. The time step uses frost tiles for visit type, day and time. The confirm step has a floating frost sheet with the amount and the continue button. New shared pieces: `BookingScreenFrame`, `BookingTile`, `useBookingCell`, `BookingPractitionerTile`, `BookingOptionsTile` and `BookingServiceTile`. Selection, availability and navigation logic are unchanged.
- `196233b18`, glass recipe: the dark `tinted` recipe is brighter (opaque `#55CCB0` to `#7CD8C2`, fill alpha 0.72 to 0.92) so the primary button is clear in dark mode. The recipe contrast test passes unchanged.
- i18n keys added in milestone 2: `home.newAppointment`, `home.appointmentDetails`, `home.noUpcomingHint`, `guest.homeWelcome`, `booking.stepConfirm`.
- Tests: assertions that pinned old visuals were updated in the home and booking step tests. `__tests__/dark-screen-colors.test.ts` now recognises `BookingScreenFrame` as a background scaffold. Payment tests are untouched in milestone 2.
- Behaviour-visible differences from before:
  - The numeric unread badge on the home bell is now a dot.
  - The date line above the greeting is removed.
  - The booking header shows three named steps instead of "Step X of 4".
  - Unavailable day cells use the disabled style instead of 40% opacity.
- Differences from the mockup:
  - The time step shows the visit-type list with price and duration, not a two-way segmented control.
  - There is no optional note field and no cancel action, because the screens have neither today.
  - Unavailable slots are not listed, so there is no struck-through slot.
  - The booking back button is static glass, not live blur.
  - The sheet radius is 28.
- Presentation only. No route, guard, booking, payment, service or API changes. No new dependencies.

### Milestone 3

Milestone 3 commits (local only, after `690c9120d`): `a3ca6279a`, `6271b5217`, `bafc79efe`, `7cbf1caef`, `4779f374d`, `d754d5e7c`, `0cfb36280`.

- `a3ca6279a`, payment screens: payment, bank transfer, checkout, success and native checkout got a style-only pass with frost tiles, inset option cells and the floating sheet. `payment-callback` is untouched. `BookingPaymentActions` is untouched.
- `6271b5217`, client and guest tabs: appointments (the first upcoming item is the deep-teal tile), explore, account, guest appointments and guest account. `AccountScaffold` and `SettingsScaffold` spacing was adjusted. All tab screens pad with `useTabBarInset`.
- `bafc79efe`, tests and press feedback: a new test covers payment method selection on the payment screen. The option cell has press feedback. An empty `PaymentMethods` list renders nothing.
- `7cbf1caef`, directory: photo-led clinic cards and clinic header, practitioner tiles with the practitioner's own photo or initials (new `InitialsDisc`), selected service rows in deep teal, branch page tiles. `AppButton` forwards a caller `accessibilityState`.
- `4779f374d`, packages and groups: cards and lists are solid tiles, detail steps use `BookingScreenFrame` with frost tiles and inset option cells, and the group detail has a photo header. Purchase, payment, return and enrollment logic is unchanged. `return.tsx`, `PackagePaymentStatus` and `PackageBookingAction` are untouched. The packages and groups confirm screens were not moved to `BookingScreenFrame`.
- `d754d5e7c`, appointment detail, notifications, rating, email and phone verification, video call chrome and the `BookingCancellation` card. A new `AppointmentFeatureTile` is used. Join window and cancellation logic are unchanged.
- `0cfb36280`, auth, not-found and error screens: `AuthFormScaffold` puts each form in one frost tile. The phone entry step shows the centre photo. Forgot and reset password, the not-found screen and the error boundary use tokens. Guest cards are solid tiles. Auth logic is unchanged and no auth test was changed.
- Payment screens went through the sensitive path. A separate tester passed the work and found one coverage gap: no test pressed a payment method on the payment screen. The new payment-method-selection test covers it. A critical reviewer on Opus returned APPROVE with three nits. Two were fixed (press feedback on the option cell, and an empty `PaymentMethods` list renders nothing). One is left open: the option entry animation is clipped at the tile edge.
- Test files changed in milestones 3 and 4: `guest-booking.test.tsx` (role assertions changed from button to radio, matching the real role), `directory.test.tsx` and `calendar-appointment-navigation.test.tsx` (mock additions only). New test files: `payment-method-selection.test.tsx`, `PaymentOptionCell.test.tsx`, `AppointmentRowCard.test.tsx`.

### Milestone 4

Milestone 4 commit: `b95ef0988` (`feat(mobile): restyle the practitioner area`).

- Practitioner area: today (the first confirmed session is the deep-teal tile), calendar, clients, client profile, appointment management (new `EmployeeAppointmentFeatureTile`), availability and edit profile.
- Presentation only. No route, guard, service or API changes.
- No i18n keys were added in milestones 3 and 4.

### Milestones 3 and 4 summary

- No file changed under `services`, `hooks`, `stores`, `lib` or `features`.
- Nothing changed outside `apps/mobile` and `docs/mobile-app`.

### Whole-branch review fixes

A read-only critical review (Opus) of the whole branch diff, `781a63d0f..b95ef0988`, returned the verdict "changes required". It found no crash, no logic change and no dropped navigation param. No file changed under `services`, `hooks`, `stores`, `lib` or `features`, and nothing changed outside `apps/mobile` and `docs/mobile-app`.

The findings were fixed in one follow-up commit, `fix(mobile): address Template 6 branch review findings`, made after `b95ef0988`:

1. Selected package option: white text on a white fill when iOS Reduce Transparency was on, because the fill was only a glass tint. `PackageOverview` now takes its colours from `useBookingCell` and paints a real background. A new `PackageOverview` test runs with reduce transparency mocked on.
2. Home next-appointment tile: it hid the load error when cached data existed. The tile now stays, and a compact row with the existing "could not load" text and Retry shows under it. Tests updated.
3. Home next-appointment tile: the end time of the upcoming appointment was no longer visible. The date line now shows the start and end time.
4. `FloatingTabBar`: a tab declared with `href: null` was not hidden under the real expo-router, which converts `href` to `tabBarItemStyle` display none. Fixed and covered by a test. The tab route guard test now also covers the `(guest)` group.
5. Nits: `JoinVideoCallButton` gets `onFeature` on the deep-teal tiles, and `FeatureChip` uses `minHeight`.

Review nits left as they are:

- The status chip on the appointment feature tiles is always mint. A cancelled or no-show appointment keeps its text but not its colour.
- The suspended screen sits inside the auth frost tile and no longer fills the screen height.

Changes listed for owner sign-off, beyond the four accepted visual differences:

- The home shows a "new appointment" tile for clients and guests in every state. It replaces the old empty-state "book now" action. The home also has a guest sign-in tile, and the clinics grid has a "see all" action.
- The home cards carousel and the package balance now sit below the practitioners tile.
- The move from native tabs to JS tabs (milestone 1) may change Android back behaviour on a non-first tab. It also drops the iOS tap-active-tab-to-scroll-to-top behaviour. The floating bar may ride above the keyboard on Android search screens.

None of these changes was checked on a device.

## Git state

- Branch: `feat/mobile-t6-redesign`.
- Worktree: `.worktrees/mobile-t6-redesign`.
- Cut from `origin/develop` at `781a63d0f`.
- Local commits only, milestones 1 and 2: `1746c9ff7`, `976902e41`, `56338062c` and `196233b18`.
- Local commits only, milestones 3 and 4, after `690c9120d`: `a3ca6279a`, `6271b5217`, `bafc79efe`, `7cbf1caef`, `4779f374d`, `d754d5e7c`, `0cfb36280` and `b95ef0988`.
- After `b95ef0988` the branch has `cdbf5d40e` (whole-branch review fixes), `688f68d55` (docs), and this docs commit. The branch is pushed to `origin/feat/mobile-t6-redesign`, with one PR into `develop` opened on 2026-12-12 on the owner's words.
- Not merged, not deployed. No store build was made.

## Checks

### Milestone 1

Run on 2026-12-12 at `976902e41`.

| Check | Result |
|---|---|
| `pnpm --dir apps/mobile typecheck` | passed |
| `pnpm --dir apps/mobile exec jest --coverage=false` | passed, 257 suites / 1979 tests |
| `pnpm --dir apps/mobile lint` | not run |
| `pnpm --dir apps/mobile test` (coverage threshold run) | not run |

### Milestone 2

Run on 2026-12-12 at `196233b18`.

| Check | Result |
|---|---|
| `pnpm --dir apps/mobile typecheck` | passed |
| `pnpm --dir apps/mobile exec jest --coverage=false` | 258 of 259 suites passed. The one failure was the background safeguard test. That test was then fixed and passes on its own (82 tests). The full suite was not re-run after that one-line test fix. |
| Hex and rgba literal scan of `apps/mobile/app` and `apps/mobile/components` | none outside tests |
| Line count of touched files | no touched file is over 350 lines |
| `pnpm --dir apps/mobile lint` | not run |
| `pnpm --dir apps/mobile test` (coverage threshold run) | not run |

Live check: see Environment.

### Milestones 3 and 4

Run on 2026-12-12 at `b95ef0988`.

| Check | Result |
|---|---|
| `pnpm --dir apps/mobile typecheck` | exit 0 |
| `pnpm --dir apps/mobile exec jest --coverage=false` | passed, 262 suites / 2000 tests |
| `pnpm --dir apps/mobile lint` | exit 0 |
| Hex and rgba literal scan of `apps/mobile/app` and `apps/mobile/components` | none outside tests |
| Line count of non-test files | none over 350 lines. The pre-existing `confirm.test.tsx` is 361 lines and was not changed in size |
| Files changed under `services`, `hooks`, `stores`, `lib` or `features` | none |
| Files changed outside `apps/mobile` and `docs/mobile-app` | none |
| Separate tester on the payment path | pass. One coverage gap found and covered by the new payment-method-selection test |
| Critical reviewer on the payment path (Opus) | APPROVE with three nits. Two fixed, one open (option entry animation clipped at the tile edge) |
| Critical review of the whole branch diff (Opus, read-only, diff `781a63d0f..b95ef0988`) | verdict: changes required. The findings were fixed in a follow-up commit (see the next subsection) |

The `pnpm --dir apps/mobile test` coverage threshold run was not run in milestones 3 and 4.

### Whole-branch review fix

Run after the follow-up commit `fix(mobile): address Template 6 branch review findings`.

| Check | Result |
|---|---|
| `pnpm --dir apps/mobile typecheck` | exit 0 |
| `pnpm --dir apps/mobile lint` | exit 0 |
| `pnpm --dir apps/mobile exec jest --coverage=false` | passed at `cdbf5d40e`, 263 suites / 2008 tests |

## Environment

Local machine. No device, TestFlight or store build. No build or delivery IDs.

Milestone 2 live check: iPhone Air simulator, debug build, Metro against the staging API. Guest browsing only: no login and no writes. Checked: guest home in light mode; booking time step in light and dark mode; slot and day selection enables the continue button.

Milestone 1 had no simulator run.

Milestones 3 and 4 live check: iPhone Air simulator, debug build, Metro against the staging API. Guest browsing only: no login and no writes, light mode. Checked: home, explore, guest appointments, guest account, clinics list, clinic detail, practitioner profile, booking time step (also in dark mode), and the login phone step.

## Not verified

- Glass blur and highlights on iOS.
- Android fallback look. The tab bar uses a raised-alpha frost fill on Android, and no live blur is wired. The booking sheet has no live blur on Android either. In milestones 3 and 4 the live blur falls back to a denser tint on the tab bar and sheets on Android. This is not checked on Android.
- Dark mode appearance of the derived glass recipes. The `tinted` recipe was brightened in milestone 2, but the dark home was not checked.
- RTL visual order of the floating tab bar.
- Bottom clearance with real safe-area insets. The home scroll content uses `useTabBarInset` (milestone 2). Milestone 3 made all tab screens pad with `useTabBarInset`. Real safe-area insets are still not checked.
- Reduce-transparency and increased-contrast rendering.
- Appearance of every screen with the new tokens.
- Loss of the employee tab bar's minimize-on-scroll behaviour. This is accepted.
- Logged-in client home with real data: the appointment tile and the package balance.
- Booking confirm step and everything after it. Milestone 3 and 4 work on these screens was checked only in the guest browsing run listed in Environment.
- Every logged-in client screen with real data: home with a real appointment, appointments tab, appointment detail, notifications, rating, verification, packages purchase and the payment screens.
- The whole practitioner area (milestone 4) on a device or simulator with a logged-in practitioner.
- Android in general, and a physical device.
- English locale and LTR layout.
- Dark mode on the home screen, and dark mode beyond the booking time step.
- VoiceOver and large text.
- A Moyasar sandbox payment on a device. This is required before any store build.
- Bank transfer receipt upload.
- iOS Reduce Transparency and Increase Contrast on a device. The package option fix is covered only by a jest test with reduce transparency mocked on.
- Android back behaviour and the keyboard with the floating tab bar.
- The owner sign-off changes listed in Scope, Whole-branch review fixes, on a device.

## Follow-ups

- Owner device review and sign-off on all four milestones.
- Moyasar sandbox payment on a device before any store build.
- Android pass: the live blur fallback on the tab bar and sheets.
- Verify the logged-in client screens and the practitioner area with real data.
- Done on 2026-12-12: owner sign-off on the behaviour changes listed in Scope, Whole-branch review fixes, before any push (the owner's word was «أعتمدها»).
- Review nits left open: the always-mint status chip on the appointment feature tiles, and the suspended screen inside the auth frost tile.
- The option entry animation is clipped at the tile edge on the payment method cells. Left open from the critical review.
- Several existing Arabic strings still use the word «حجز» (for example the "احجز موعدًا" buttons and the guest account intro) while the terminology rule asks for «موعد». These are left unchanged because the redesign did not change copy.
- Packages and groups confirm screens were not moved to `BookingScreenFrame`.
- Unused components were left in place: `FeaturedClinics`, `SupportSessions`, `HomeSectionHeading`, `PractitionerCard` and the chat quick actions.
- One PR to `develop`: opened on the owner's words on 2026-12-12 («ارفع وافتح PR»). Merging it still needs the owner's words.
- Milestone 2 follow-ups that are now done locally: milestone 3 screen parts, and the full `pnpm --dir apps/mobile exec jest --coverage=false` run (passed at `b95ef0988`, 262 suites / 2000 tests). Lint was run at `b95ef0988` and exits 0.
