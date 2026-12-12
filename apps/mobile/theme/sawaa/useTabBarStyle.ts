import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { useTheme } from '../useTheme';
import { getSawaaRoles, sawaaColors, withAlpha } from './tokens';
import { useSawaaColors } from './useSawaaColors';

/** Navigation glass uses neutral ink so the teal action colour stays with primary actions. */
export function useTabBarStyle() {
  const dir = useDir();
  const { scheme } = useTheme();
  const colors = useSawaaColors();
  const roles = getSawaaRoles(scheme);
  const dark = scheme === 'dark';
  const white = roles.feature.foreground;
  return {
    tint: withAlpha(white, dark ? 0.06 : 0.23),
    opaque: roles.surfaceHigh,
    shadow: sawaaColors.ink[900],
    rim: withAlpha(colors.ink[700], dark ? 0.38 : 0.25),
    light: withAlpha(white, dark ? 0.57 : 0.96),
    sheen: [withAlpha(white, dark ? 0.13 : 0.48), withAlpha(white, 0.01),
      withAlpha(white, 0.025), withAlpha(white, dark ? 0.1 : 0.34)] as const,
    activeForeground: colors.ink[900],
    idleForeground: colors.ink[700],
    idleFontFamily: getFontName(dir.locale, '500'),
    activeFontFamily: getFontName(dir.locale, '600'),
  } as const;
}
