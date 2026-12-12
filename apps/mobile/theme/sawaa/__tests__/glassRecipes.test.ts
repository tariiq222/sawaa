import {
  GLASS_RECIPE_NAMES, ambientBlobs, getGlassRecipe, getGlassShadowStyle, getSawaaRoles,
  glassRaisedAlpha, sawaaRadius, sawaaSpacing, sawaaType,
  type GlassRecipeName,
} from '../tokens';

const SCHEMES = ['light', 'dark'] as const;
type Rgb = [number, number, number];

function parse(color: string): { rgb: Rgb; alpha: number } {
  if (color.startsWith('#')) {
    const [r, g, b] = color.slice(1).match(/../g)!.map((pair) => parseInt(pair, 16));
    return { rgb: [r, g, b], alpha: 1 };
  }
  const [r, g, b, a = 1] = color.match(/[\d.]+/g)!.map(Number);
  return { rgb: [r, g, b], alpha: a };
}

function over(top: string, bottom: Rgb): Rgb {
  const { rgb, alpha } = parse(top);
  return rgb.map((c, i) => c * alpha + bottom[i] * (1 - alpha)) as Rgb;
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const rgbOf = (hex: string) => parse(hex).rgb;

describe('glass recipes', () => {
  it('defines every named recipe for light and dark', () => {
    expect([...GLASS_RECIPE_NAMES].sort())
      .toEqual(['disabled', 'frost', 'inset', 'onFeature', 'photoChip', 'tinted']);
    for (const scheme of SCHEMES) {
      for (const name of GLASS_RECIPE_NAMES) {
        const recipe = getGlassRecipe(name, scheme);
        expect(recipe.fill).toBeTruthy();
        expect(recipe.foreground).toBeTruthy();
        expect(recipe.raisedFill).toBeTruthy();
      }
    }
  });

  it.each(SCHEMES)('gives every %s recipe a fully opaque fallback fill', (scheme) => {
    for (const name of GLASS_RECIPE_NAMES) {
      const { opaque, opaqueBorder } = getGlassRecipe(name, scheme);
      expect(opaque).toMatch(/^#[0-9A-Fa-f]{6}$/);
      if (opaqueBorder) expect(opaqueBorder).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it('matches the approved light values', () => {
    expect(getGlassRecipe('frost', 'light')).toMatchObject({
      fill: 'rgba(255,255,255,0.55)', blur: 22, border: 'rgba(255,255,255,0.75)',
      highlight: 'rgba(255,255,255,0.9)', foreground: '#0A2A2A',
    });
    expect(getGlassRecipe('tinted', 'light')).toMatchObject({
      fill: 'rgba(85,204,176,0.72)', blur: 22, border: 'rgba(255,255,255,0.6)', foreground: '#0A2A2A',
    });
    expect(getGlassRecipe('onFeature', 'light')).toMatchObject({
      fill: 'rgba(255,255,255,0.18)', blur: 16, border: 'rgba(255,255,255,0.35)', foreground: '#FFFFFF',
    });
    expect(getGlassRecipe('photoChip', 'light')).toMatchObject({
      fill: 'rgba(6,28,27,0.58)', blur: 16, border: 'rgba(255,255,255,0.28)', foreground: '#FFFFFF',
    });
    expect(getGlassRecipe('inset', 'light')).toMatchObject({
      fill: 'rgba(255,255,255,0.6)', blur: 0, border: 'rgba(255,255,255,0.8)',
    });
    expect(getGlassRecipe('disabled', 'light')).toMatchObject({
      fill: 'rgba(10,42,42,0.06)', blur: 0, border: null, foreground: '#4D6868',
    });
  });

  it('raises frost from 0.55 to about 0.86 when live blur is unavailable', () => {
    expect(glassRaisedAlpha.frost).toBe(0.86);
    expect(getGlassRecipe('frost', 'light').raisedFill).toBe('rgba(255,255,255,0.86)');
  });

  describe.each(SCHEMES)('contrast in %s', (scheme) => {
    it.each(GLASS_RECIPE_NAMES)('%s foreground reads on its opaque fallback (>= 4.5:1)', (name) => {
      const { foreground, opaque } = getGlassRecipe(name, scheme);
      expect(contrast(rgbOf(foreground), rgbOf(opaque))).toBeGreaterThanOrEqual(4.5);
    });

    it.each(GLASS_RECIPE_NAMES)('%s foreground reads on its raised fill over its surface (>= 4.5:1)', (name) => {
      const { foreground, raisedFill } = getGlassRecipe(name, scheme);
      const roles = getSawaaRoles(scheme);
      // The button in the feature tile sits on the tile, not on the ground.
      const surface = rgbOf(name === 'onFeature' ? roles.feature.fill : roles.background);
      expect(contrast(rgbOf(foreground), over(raisedFill, surface))).toBeGreaterThanOrEqual(4.5);
    });
  });

  it.each(SCHEMES)('keeps translucent recipes readable over the surface they sit on in %s', (scheme) => {
    const roles = getSawaaRoles(scheme);
    const ground = rgbOf(roles.background);
    const feature = rgbOf(roles.feature.fill);
    const onGround: GlassRecipeName[] = ['frost', 'tinted', 'inset', 'disabled'];
    for (const name of onGround) {
      const { fill, foreground } = getGlassRecipe(name, scheme);
      expect(contrast(rgbOf(foreground), over(fill, ground))).toBeGreaterThanOrEqual(4.5);
    }
    const onFeature = getGlassRecipe('onFeature', scheme);
    expect(contrast(rgbOf(onFeature.foreground), over(onFeature.fill, feature))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(SCHEMES)('keeps the photo chip readable over a bright photo in %s', (scheme) => {
    // 0.58 alpha reads down to a very bright photo; a pure white one is below 4.5:1 in light.
    const { fill, foreground } = getGlassRecipe('photoChip', scheme);
    expect(contrast(rgbOf(foreground), over(fill, [225, 225, 225]))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('feature, action and selection roles', () => {
  it('uses the approved light values', () => {
    const roles = getSawaaRoles('light');
    expect(roles.background).toBe('#EEF3F2');
    expect(roles.feature).toEqual({ fill: '#0E4B43', foreground: '#FFFFFF', muted: '#7CD8C2' });
    expect(roles.selection).toEqual({ fill: '#0E4B43', foreground: '#FFFFFF' });
    expect(roles.action.fill).toBe('#55CCB0');
    expect(roles.action.foreground).toBe('#0A2A2A');
  });

  it.each(SCHEMES)('keeps feature text and muted tint readable on the feature tile in %s', (scheme) => {
    const { feature } = getSawaaRoles(scheme);
    expect(contrast(rgbOf(feature.foreground), rgbOf(feature.fill))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(rgbOf(feature.muted), rgbOf(feature.fill))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(SCHEMES)('separates the feature tile from the ground in %s', (scheme) => {
    const roles = getSawaaRoles(scheme);
    expect(contrast(rgbOf(roles.feature.fill), rgbOf(roles.background))).toBeGreaterThanOrEqual(1.4);
  });
});

describe('shadow, ambient and scale tokens', () => {
  it('describes the glass and tinted shadows for iOS', () => {
    expect(getGlassShadowStyle('glass', 'light')).toEqual({
      shadowColor: '#0A2A2A', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.14, shadowRadius: 15,
    });
    expect(getGlassShadowStyle('tinted', 'light')).toMatchObject({
      shadowColor: '#0E4B43', shadowOpacity: 0.22, shadowRadius: 13,
    });
    expect(Object.keys(getGlassShadowStyle('glass', 'dark'))).not.toContain('elevation');
  });

  it('keeps the three ambient blobs, softer in dark mode', () => {
    expect(ambientBlobs.light.map((b) => [b.color, b.opacity])).toEqual([
      ['#55CCB0', 0.45], ['#14A89A', 0.28], ['#7CD8C2', 0.4],
    ]);
    ambientBlobs.dark.forEach((blob, i) => expect(blob.opacity).toBeLessThan(ambientBlobs.light[i].opacity));
  });

  it('adds the bento radius, spacing and type roles without removing the old ones', () => {
    expect(sawaaRadius).toMatchObject({ tile: 28, bar: 32, cell: 18, chip: 16, xl: 24, pill: 999 });
    expect(sawaaSpacing).toMatchObject({ bento: 10, flow: 8, lg: 16 });
    expect(sawaaType.tileNumeral).toEqual({ fontSize: 36, lineHeight: 40, weight: '700' });
    expect(sawaaType.screenTitle).toEqual({ fontSize: 24, lineHeight: 31, weight: '700' });
    expect(sawaaType.flowTitle).toEqual({ fontSize: 22, lineHeight: 29, weight: '700' });
    expect(sawaaType.body.fontSize).toBe(14);
  });
});
