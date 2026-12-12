/**
 * Glass recipes for the "bento + glass" look (owner decision 2026-12-12).
 *
 * Pure data: no React and no imports from the other theme modules, so tokens.ts
 * can re-export it without a cycle. Hex/rgba literals are allowed here.
 *
 * A recipe is one named material. `fill` is the translucent tint drawn over a
 * live blur (or over the ground when the surface is static). `raisedFill` is the
 * denser tint used when live blur is unavailable. `opaque` is the solid fill used
 * when "reduce transparency" is on; `foreground` always meets 4.5:1 against it.
 */

export type GlassScheme = 'light' | 'dark';
export type GlassRecipeName = 'frost' | 'tinted' | 'onFeature' | 'photoChip' | 'inset' | 'disabled';
export type GlassShadowName = 'glass' | 'tinted';

export type GlassRecipe = {
  /** Translucent tint over the live blur, or over the ground when static. */
  readonly fill: string;
  /** Denser tint used when live blur is unavailable. */
  readonly raisedFill: string;
  /** Solid fill used when "reduce transparency" is on. */
  readonly opaque: string;
  /** Backdrop blur intensity (0 = no blur). */
  readonly blur: number;
  readonly border: string | null;
  /** Border used with the opaque fill, so the shape still reads. */
  readonly opaqueBorder: string | null;
  /** 1px light line along the top edge. */
  readonly highlight: string | null;
  readonly foreground: string;
  readonly shadow: GlassShadowName | null;
};

type Rgb = readonly [number, number, number];
const rgba = (rgb: Rgb, alpha: number) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;

const WHITE: Rgb = [255, 255, 255];
const INK: Rgb = [10, 42, 42];
const MINT: Rgb = [85, 204, 176];
/** Brighter mint for the dark scheme, so the primary action stays vivid over the dark ground. */
const MINT_BRIGHT: Rgb = [124, 216, 194];
const PHOTO: Rgb = [6, 28, 27];
const DARK_GLASS: Rgb = [12, 36, 36];
const DARK_RAISED: Rgb = [17, 48, 47];

/** Fill alpha when live blur is unavailable (frost 0.55 becomes 0.86). */
export const glassRaisedAlpha = {
  frost: 0.86,
  tinted: 0.94,
  onFeature: 0.25,
  photoChip: 0.82,
  inset: 0.6,
  disabled: 0.06,
} as const satisfies Record<GlassRecipeName, number>;

const INK_TEXT = '#0A2A2A';

const lightRecipes: Record<GlassRecipeName, GlassRecipe> = {
  frost: {
    fill: rgba(WHITE, 0.55), raisedFill: rgba(WHITE, glassRaisedAlpha.frost), opaque: '#F7FAF9',
    blur: 22, border: rgba(WHITE, 0.75), opaqueBorder: '#C9D8D5', highlight: rgba(WHITE, 0.9),
    foreground: INK_TEXT, shadow: 'glass',
  },
  tinted: {
    fill: rgba(MINT, 0.72), raisedFill: rgba(MINT, glassRaisedAlpha.tinted), opaque: '#55CCB0',
    blur: 22, border: rgba(WHITE, 0.6), opaqueBorder: '#3FBFA3', highlight: rgba(WHITE, 0.7),
    foreground: INK_TEXT, shadow: 'tinted',
  },
  onFeature: {
    fill: rgba(WHITE, 0.18), raisedFill: rgba(WHITE, glassRaisedAlpha.onFeature), opaque: '#2B6B61',
    blur: 16, border: rgba(WHITE, 0.35), opaqueBorder: '#5E968C', highlight: null,
    foreground: '#FFFFFF', shadow: null,
  },
  photoChip: {
    fill: rgba(PHOTO, 0.58), raisedFill: rgba(PHOTO, glassRaisedAlpha.photoChip), opaque: '#061C1B',
    blur: 16, border: rgba(WHITE, 0.28), opaqueBorder: '#3B5553', highlight: rgba(WHITE, 0.25),
    foreground: '#FFFFFF', shadow: null,
  },
  inset: {
    fill: rgba(WHITE, 0.6), raisedFill: rgba(WHITE, glassRaisedAlpha.inset), opaque: '#FFFFFF',
    blur: 0, border: rgba(WHITE, 0.8), opaqueBorder: '#D5E0DE', highlight: null,
    foreground: INK_TEXT, shadow: null,
  },
  disabled: {
    fill: rgba(INK, 0.06), raisedFill: rgba(INK, glassRaisedAlpha.disabled), opaque: '#E3EAE8',
    blur: 0, border: null, opaqueBorder: null, highlight: null,
    foreground: '#4D6868', shadow: null,
  },
};

const darkRecipes: Record<GlassRecipeName, GlassRecipe> = {
  frost: {
    fill: rgba(DARK_GLASS, 0.55), raisedFill: rgba(DARK_RAISED, 0.88), opaque: '#0C2424',
    blur: 22, border: rgba(WHITE, 0.14), opaqueBorder: '#2A4A47', highlight: rgba(WHITE, 0.22),
    foreground: '#E8F4F2', shadow: 'glass',
  },
  tinted: {
    fill: rgba(MINT_BRIGHT, 0.92), raisedFill: rgba(MINT_BRIGHT, 0.97), opaque: '#7CD8C2',
    blur: 22, border: rgba(WHITE, 0.45), opaqueBorder: '#A5E6D5', highlight: rgba(WHITE, 0.6),
    foreground: INK_TEXT, shadow: 'tinted',
  },
  onFeature: {
    fill: rgba(WHITE, 0.14), raisedFill: rgba(WHITE, 0.22), opaque: '#2C6157',
    blur: 16, border: rgba(WHITE, 0.28), opaqueBorder: '#5E968C', highlight: null,
    foreground: '#FFFFFF', shadow: null,
  },
  photoChip: {
    fill: rgba(PHOTO, 0.62), raisedFill: rgba(PHOTO, glassRaisedAlpha.photoChip), opaque: '#061C1B',
    blur: 16, border: rgba(WHITE, 0.24), opaqueBorder: '#3B5553', highlight: rgba(WHITE, 0.2),
    foreground: '#FFFFFF', shadow: null,
  },
  inset: {
    fill: rgba(WHITE, 0.08), raisedFill: rgba(WHITE, 0.08), opaque: '#173632',
    blur: 0, border: rgba(WHITE, 0.14), opaqueBorder: '#2A4A47', highlight: null,
    foreground: '#E8F4F2', shadow: null,
  },
  disabled: {
    fill: rgba(WHITE, 0.06), raisedFill: rgba(WHITE, 0.06), opaque: '#1A2F2D',
    blur: 0, border: null, opaqueBorder: null, highlight: null,
    foreground: '#A5C1BC', shadow: null,
  },
};

export const glassRecipes = { light: lightRecipes, dark: darkRecipes } as const;

export const GLASS_RECIPE_NAMES = Object.keys(lightRecipes) as GlassRecipeName[];

export function getGlassRecipe(name: GlassRecipeName, scheme: GlassScheme): GlassRecipe {
  return glassRecipes[scheme === 'dark' ? 'dark' : 'light'][name];
}

/** `blur` is the CSS blur radius from the mockup; RN's shadowRadius is about half. */
export const glassShadows = {
  light: {
    glass: { offsetY: 10, blur: 30, color: '#0A2A2A', opacity: 0.14 },
    tinted: { offsetY: 10, blur: 26, color: '#0E4B43', opacity: 0.22 },
  },
  dark: {
    glass: { offsetY: 10, blur: 30, color: '#000000', opacity: 0.35 },
    tinted: { offsetY: 10, blur: 26, color: '#000000', opacity: 0.3 },
  },
} as const;

/**
 * iOS shadow style for a named shadow. Apply on iOS only: translucent surfaces on
 * Android get no `elevation` (it paints a dark slab under the glass).
 */
export function getGlassShadowStyle(name: GlassShadowName, scheme: GlassScheme) {
  const s = glassShadows[scheme === 'dark' ? 'dark' : 'light'][name];
  return {
    shadowColor: s.color,
    shadowOffset: { width: 0, height: s.offsetY },
    shadowOpacity: s.opacity,
    shadowRadius: s.blur / 2,
  } as const;
}

export type AmbientBlob = {
  readonly color: string;
  readonly opacity: number;
  /** Visible diameter of the blob before softening, in dp. */
  readonly size: number;
  /** Extra radius that the gradient fades out over, in dp. */
  readonly spread: number;
  /**
   * Physical offsets, deliberately not mirrored in RTL. They follow the Arabic
   * mockup (the design's "start" is the right edge).
   */
  readonly top?: number;
  readonly bottom?: number;
  readonly left?: number;
  readonly right?: number;
};

const blobShapes = [
  { color: '#55CCB0', size: 260, spread: 70, top: -80, right: -70 },
  { color: '#14A89A', size: 300, spread: 70, top: 320, left: -150 },
  { color: '#7CD8C2', size: 240, spread: 70, bottom: -60, right: 40 },
] as const;

/** Light: 0.45 / 0.28 / 0.40. Dark: the same blobs at lower opacity. */
export const ambientBlobs: Record<GlassScheme, readonly AmbientBlob[]> = {
  light: blobShapes.map((blob, i) => ({ ...blob, opacity: [0.45, 0.28, 0.4][i] })),
  dark: blobShapes.map((blob, i) => ({ ...blob, opacity: [0.22, 0.14, 0.18][i] })),
};
