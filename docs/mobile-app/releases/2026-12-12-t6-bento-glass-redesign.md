# Mobile visual redesign "Template 6: bento + glass" - 2026-12-12

## Change

The owner approved the visual direction "Template 6: bento + glass" on 2026-12-12. It supersedes the 2026-09-30 decision "solid cards, glass only on the bottom bar", which is recorded in `apps/mobile/DESIGN_SYSTEM.md`.

The redesign is delivered in four milestones. This record covers milestones 1 and 2.

## Status

Milestone 1 of 4 is complete: foundations, shared components and the floating tab bar.

Milestone 2 of 4 is done locally: the client and guest home, and the booking service, time and confirm steps.

The owner asked to continue through the remaining milestones. Milestone 3 is in progress: payment screens (style pass), other tabs, directory, packages and groups, appointment detail and notifications, and auth screens.

Screens not yet redesigned: the logged-in client home (live appointment and package data), the confirm step's successors, the remaining client screens and the employee area.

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
- i18n keys added: `home.newAppointment`, `home.appointmentDetails`, `home.noUpcomingHint`, `guest.homeWelcome`, `booking.stepConfirm`.
- Tests: assertions that pinned old visuals were updated in the home and booking step tests. `__tests__/dark-screen-colors.test.ts` now recognises `BookingScreenFrame` as a background scaffold. Payment tests are untouched.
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

## Git state

- Branch: `feat/mobile-t6-redesign`.
- Worktree: `.worktrees/mobile-t6-redesign`.
- Cut from `origin/develop` at `781a63d0f`.
- Local commits only: `1746c9ff7`, `976902e41`, `56338062c` and `196233b18`.
- Not pushed, no PR, not merged, not deployed.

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

## Environment

Local machine. No device, TestFlight or store build. No build or delivery IDs.

Milestone 2 live check: iPhone Air simulator, debug build, Metro against the staging API. Guest browsing only: no login and no writes. Checked: guest home in light mode; booking time step in light and dark mode; slot and day selection enables the continue button.

Milestone 1 had no simulator run.

## Not verified

- Glass blur and highlights on iOS.
- Android fallback look. The tab bar uses a raised-alpha frost fill on Android, and no live blur is wired. The booking sheet has no live blur on Android either.
- Dark mode appearance of the derived glass recipes. The `tinted` recipe was brightened in milestone 2, but the dark home was not checked.
- RTL visual order of the floating tab bar.
- Bottom clearance with real safe-area insets. The home scroll content now uses `useTabBarInset`. The other tab screens do not yet, so their last content may sit under the bar until their parts land.
- Reduce-transparency and increased-contrast rendering.
- Appearance of every screen with the new tokens.
- Loss of the employee tab bar's minimize-on-scroll behaviour. This is accepted.
- Logged-in client home with real data: the appointment tile and the package balance.
- Booking confirm step and everything after it.
- Android in general, and a physical device.
- English locale.
- Dark mode on the home screen.
- VoiceOver.

## Follow-ups

- Milestone 3 screen parts: payment screens (style only), other tabs, directory, packages and groups, appointment detail and notifications, auth screens and the employee area.
- Verify the logged-in client home with real data.
- Run the full `pnpm --dir apps/mobile exec jest --coverage=false` again, since the last full run was before the one-line test fix.
- Run lint: `pnpm --dir apps/mobile lint`.
- Independent review before any push.
- Moyasar sandbox payment on a device before any store build.
