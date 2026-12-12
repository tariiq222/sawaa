import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { useTheme } from '../useTheme';
import { getSawaaRoles } from './tokens';
import { useSawaaColors } from './useSawaaColors';

/**
 * Floating tab bar colours and fonts. The selected tab is a solid dark pill
 * (ink in light mode, the `selection` role in dark mode where ink turns light);
 * idle tabs use the secondary text colour.
 */
export function useTabBarStyle() {
  const dir = useDir();
  const { scheme } = useTheme();
  const colors = useSawaaColors();
  const roles = getSawaaRoles(scheme);
  const active = scheme === 'dark'
    ? roles.selection
    : { fill: colors.ink[900], foreground: roles.feature.foreground };
  return {
    activeFill: active.fill,
    activeForeground: active.foreground,
    idleForeground: colors.ink[500],
    idleFontFamily: getFontName(dir.locale, '500'),
    activeFontFamily: getFontName(dir.locale, '600'),
  } as const;
}
