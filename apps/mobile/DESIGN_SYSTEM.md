# Sawaa Mobile — Design System

> **STATUS (2026-04-26):** Visual-language reference for the "Mental Health
> Home" prototype. The runtime tokens have since been ported to
> [`apps/mobile/theme/sawaa/`](theme/sawaa/) (`tokens.ts`). The deprecated
> `glass.ts` has been removed. The `src/*`
> paths referenced below are from the original prototype and no longer
> exist in this app — treat them as historical citations. Use this doc
> for the *principles*, and consult `apps/mobile/theme/sawaa/` for the
> currently-shipping values. App-level conventions live in
> [`CLAUDE.md`](CLAUDE.md).

Source of truth for the "Mental Health Home" visual language.

> **UPDATE (2026-12-12, owner decision):** the app adopts the **bento + glass**
> look. Glass is used on key elements through named recipes
> (`theme/sawaa/glassRecipes.ts`). This supersedes the 2026-09-30 decision
> "solid cards, glass only on the bottom bar". Sections 1, 2, 4, 5 and 6 below
> describe the new system; the legacy `variant` / `material` props on
> `GlassSurface` remain available. The compact home uses native Liquid Glass for supported controls as described in section 6.

---

## 1. Principles

1. **Clarity before effects** — glass lives on key elements only (tab bar, floating sheet, header buttons, flow tiles, the primary CTA, chips on photos). Every glass recipe has an opaque fallback and text that reads on it (4.5:1).
2. **Arabic-first** — RTL is not an afterthought; `writingDirection: 'rtl'` + logical-start alignment.
3. **Three tiers of everything** — shape, depth, and translucency each have exactly 3 levels. No free-form values.
4. **Apple-grade motion** — ease-out-quart only; animate `transform` + `opacity` only; no bounce/elastic.
5. **Tokens, not colors** — **STRICT: No inline hex codes (#...) allowed in components.** Every visual value must come from `sawaaTokens` or `sawaaColors`.

---

## 2. Color

Consult [`apps/mobile/theme/sawaa/tokens.ts`](theme/sawaa/tokens.ts) for the canonical palette.

### Core (Sawaa palette)

| Token | Use |
|---|---|
| `sawaaColors.teal[700]` | Primary text, icons, strong accents |
| `sawaaColors.teal[500]` | Secondary brand accent |
| `sawaaColors.ink[500]` | Secondary text, inactive icons |

### Roles (`getSawaaRoles(scheme)`)

| Role | Light value | Use |
|---|---|---|
| `background` | `#EEF3F2` | Screen ground (dark: `#0a1f1e`) |
| `action` | fill `#106F66`, foreground `#FFFFFF` | Primary CTA. Dark mode uses ink on mint |
| `feature` | fill `#105D55`, foreground `#FFFFFF`, muted `#BAECE2` | Deep teal bento tile and the text/icons on it |
| `selection` | fill `#106F66`, foreground `#FFFFFF` | Selected segment / current choice |
| `danger`, `destructive` | unchanged | Errors and destructive actions |

### Ground and ambient light

`AquaBackground` paints the flat ground plus three soft radial blobs
(`ambientBlobs`): `#55CCB0` at 0.29, `#14A89A` at 0.19, `#7CD8C2` at 0.26 (lower
opacity in dark). They give glass something to refract. They are decorative,
hidden from assistive tech, and use physical offsets so they do not mirror in RTL.
The PNG wash is no longer used.

### Glass layer tokens

| Token | Role |
|---|---|
| `sawaaColors.glass.bg` | Default glass tint |
| `sawaaColors.glass.bgStrong` | Hero / CTA glass |
| `sawaaColors.glass.border` | Specular border |
| `sawaaColors.accent.coral` | Unread indicator / Errors |

### Semantic accents

| Accent | Token |
|---|---|
| Error | `sawaaColors.accent.coral` |
| Success | `sawaaColors.teal[500]` |
| Warning | `sawaaColors.accent.amber` |

---

## 3. Typography

**Font**: `IBM Plex Sans Arabic` — single family for display + body. Don't pair with a Latin family; weights within the family cover hierarchy.

**Scale** (fixed rem-equivalent; no fluid `clamp` in mobile):

| Role | Size | Weight | Line-height | Example |
|---|---|---|---|---|
| Display | 32 | 800 | 42 | Home greeting "مرحباً سارة" |
| Heading | 24 | 800 | 30 | Section titles |
| Subheading | 18 | 700 | 24 | Card titles |
| Body | 14 | 400 | 20 | Default body |
| Caption | 12 | 500 | 16 | Metadata, city names |
| Micro | 11 | 500–700 | 14 | Tab labels, tiny pills |
| Tile numeral | 36 | 700 | 40 | Big number in a bento tile (`tileNumeral`) |
| Screen title | 24 | 700 | 31 | Tab screen title (`screenTitle`) |
| Flow title | 22 | 700 | 29 | Title inside a booking/flow step (`flowTitle`) |

**Rules**:
- Arabic numerals only in UI (no `toLocaleString` pre-translation).
- All Arabic text: `textAlign: "right"`, `writingDirection: "rtl"`.
- `includeFontPadding: false` on any heading to kill Android top-space.

---

## 4. Shape (radius)

| Token | Value | Use |
|---|---|---|
| `sawaaTokens.radius.lg` | `20` | All content cards |
| `sawaaTokens.radius.xl` | `24` | Elevated surfaces (tab bar, hero panels) |
| `sawaaTokens.radius.md` | `16` | Images/Inputs nested inside cards |
| `sawaaTokens.radius.pill` | `999` | Fully-rounded capsules |
| `sawaaTokens.radius.tile` | `28` | Bento tile |
| `sawaaTokens.radius.bar` | `32` | Floating bar (tab bar, sheet) |
| `sawaaTokens.radius.cell` | `18` | Cell inside a glass tile |
| `sawaaTokens.radius.chip` | `16` | Chip on a photo |

Only these values — no ad-hoc numbers.

---

## 5. Depth (shadow)

Legacy surfaces (no `recipe`) use opaque semantic surfaces and restrained borders. Native Liquid Glass owns its depth. Fallback recipe surfaces use the light values below on iOS. Android translucent surfaces have no elevation.

| Token | Value | Recipe |
|---|---|---|
| `glassShadows.glass` | y 5, blur 20, ink at 0.08 | `frost` |
| `glassShadows.tinted` | y 5, blur 18, deep teal at 0.12 | `tinted` |

Use `getGlassShadowStyle(name, scheme)`; avoid ad-hoc shadow styles. Spacing adds `bento` (10, gap between tiles) and `flow` (8, gap between flow rows).

---

## 6. Glass (translucency)

`GlassSurface` takes a `recipe` and a `live` flag.

| Recipe | Light fill | Blur | Border | Text | Use |
|---|---|---|---|---|---|
| `frost` | white 0.55 | 22 | white 0.75, top highlight 0.9 | ink 900 | Tab bar, floating sheet, header buttons, flow tiles |
| `tinted` | teal 0.94 | 22 | white 0.6 | white | Primary CTA, current step |
| `onFeature` | white 0.12 | 16 | white 0.35 | white | Button inside the deep teal tile |
| `photoChip` | dark (6,28,27) 0.70 | 16 | white 0.28 | white | Chip over a photo |
| `inset` | white 0.6 | none | white 0.8 | ink 900 | Cell inside a glass tile |
| `disabled` | ink 0.06 | none | none | ink 500 | Disabled control |

Every recipe has a dark counterpart and an opaque fallback (`getGlassRecipe(name, scheme).opaque`). Tests hold each foreground at 4.5:1 or better on that fallback.

- **Native glass** uses `expo-glass-effect` when both runtime checks pass on iOS and transparency and contrast settings permit it. Floating controls, interactive frost/tinted/on-feature actions and explicitly marked rails use one system layer. Native surfaces skip the custom blur, shine and shadow.
- **Fallback** uses real backdrop blur for `live` surfaces where available. Quiet content tiles and photo labels keep their static treatment.
- **Accessibility** uses opaque fills for reduced transparency, a strong border for increased contrast and no interactive glass motion for reduced motion.
- **Android live blur** needs a blur target. Wrap the screen in `BlurTargetProvider`, put the scrolling content in `<BlurTarget>`, and render live surfaces as siblings outside it. It uses the SDK 31+ method (`dimezisBlurViewSdk31Plus`). With no target, or below Android 12, a live surface uses the denser `raisedFill` instead (frost 0.55 becomes 0.86; `glassRaisedAlpha`).

```tsx
<BlurTargetProvider>
  <BlurTarget style={{ flex: 1 }}><ScrollContent /></BlurTarget>
  <GlassSurface recipe="frost" live radius={sawaaRadius.bar}><TabBarItems /></GlassSurface>
</BlurTargetProvider>
```

Legacy `variant` (`clear` / `regular` / `strong`) and `material="glass"` keep working for existing callers; new work uses recipes.

### 6.1 Press feedback

Native pressables use system interaction. On iOS 26 and newer, Home categories and bottom navigation use UIKit UITabBar through the SawaaTabs Expo module. UIKit owns symbol layout, selection, touch feedback and glass. Do not add a second lens or glass background. Android, older iOS versions and builds without the native module use GlassTabStrip, which respects reduced motion and reduced transparency. Home rows enter through a 7 pt translation over 240 ms staggered by 35 ms, without animating glass opacity. Respect Reduce Motion.

---

## 7. Motion

| Token | Value | Use |
|---|---|---|
| Standard easing | `cubic-bezier(0.2, 0.9, 0.25, 1)` | Hover, press, micro-interactions |
| Stage easing | `cubic-bezier(0.32, 0.72, 0.15, 1)` | Large layout shifts (header search expand) |
| Short duration | `220ms` | Press, hover |
| Medium duration | `360ms` | Staged reveal |

---

## 8. Spacing

Consult `sawaaTokens.spacing`.

---

## 9. RTL

- Every `flexDirection: "row"` involving localized content becomes **`row-reverse`**.
- Every `Text` with Arabic content gets `textAlign: "right"` + `writingDirection: "rtl"`.
- Tab bar layout: `row-reverse` so Home tab sits on the RTL-start (right) side.
- Avoid hard-coded `left`/`right` offsets for UI chrome — use `start`/`end`-equivalent logic via `row-reverse`.

---

## 10. Components — canonical patterns

### 10.1 Card (content)

```tsx
<Glass variant="regular" radius={sawaaTokens.radius.lg}>
  <CardContent />
</Glass>
```

### 10.2 Floating bar (tab bar, floating sheet)

```tsx
<GlassSurface recipe="frost" live radius={sawaaTokens.radius.bar} style={{ bottom: 10 }}>
```

### 10.3 Pill / capsule

```tsx
<Glass variant="regular" radius={sawaaTokens.radius.pill}>
```

### 10.4 Rating pill

```tsx
<View style={{ backgroundColor: sawaaColors.glass.bgSoft, borderRadius: 999 }}>
  <Ionicons name="star" color={sawaaColors.accent.amber} />
  <Text style={{ color: sawaaColors.teal[700] }}>4.8</Text>
</View>
```
