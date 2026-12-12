# Mobile visual redesign "Template 6 — bento + glass" — 2026-12-12

## Change

The owner approved the visual direction "Template 6 — bento + glass" on 2026-12-12. It supersedes the 2026-09-30 decision "solid cards, glass only on the bottom bar", which is recorded in `apps/mobile/DESIGN_SYSTEM.md`.

The redesign is delivered in four milestones. This record covers milestone 1 only.

## Status

Milestone 1 of 4 is complete: foundations, shared components and the floating tab bar.

Screens have not been redesigned yet. Home, the booking flow, the remaining client screens and the employee area are later milestones.

## Scope

- Milestone 1 commits: `1746c9ff7` (design foundations) and `976902e41` (shared components and floating tab bar).
- `1746c9ff7`: tokens, glass recipes for light and dark with opaque fallbacks, the `GlassSurface` recipe and live props, an Android blur target context, and the ambient background.
- `976902e41`: shared components restyled. New `Tile`, `PhotoTile`, `IconButton` and `StepIndicator`. Tinted-glass primary button. Frosted floating action sheet. A custom `FloatingTabBar` replaces the system `NativeTabs` chrome in the client, employee and guest tab layouts. New `useTabBarInset` hook.
- Presentation only. No route, guard, booking, payment, service or API changes. No new dependencies.

## Git state

- Branch: `feat/mobile-t6-redesign`.
- Worktree: `.worktrees/mobile-t6-redesign`.
- Cut from `origin/develop` at `781a63d0f`.
- Local commits only. Not pushed, no PR, not merged, not deployed.

## Checks

Run on 2026-12-12 at `976902e41`.

| Check | Result |
|---|---|
| `pnpm --dir apps/mobile typecheck` | passed |
| `pnpm --dir apps/mobile exec jest --coverage=false` | passed, 257 suites / 1979 tests |
| `pnpm --dir apps/mobile lint` | not run |
| `pnpm --dir apps/mobile test` (coverage threshold run) | not run |

## Environment

Local machine only. No simulator, device, TestFlight or store build. No build or delivery IDs.

## Not verified

- Glass blur and highlights on iOS.
- Android fallback look. The tab bar uses a raised-alpha frost fill on Android, and no live blur is wired.
- Dark mode appearance of the derived glass recipes.
- RTL visual order of the floating tab bar.
- Bottom clearance with real safe-area insets. Tab screens do not yet add `useTabBarInset` to their scroll content, so the last content of tab screens may sit under the bar until the screen parts land.
- Reduce-transparency and increased-contrast rendering.
- Appearance of every screen with the new tokens.
- Loss of the employee tab bar's minimize-on-scroll behaviour. This is accepted.

## Follow-ups

- Screen parts: home, booking steps, payment screens (style only), other tabs, directory, packages and groups, appointment detail, auth and the employee area.
- Independent review before any push.
- Moyasar sandbox payment on a device before any store build.
