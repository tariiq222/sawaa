import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { sawaaSpacing } from './tokens';

/** Floating tab bar geometry, shared by the bar and by the screens that scroll beneath it. */
export const TAB_BAR_HEIGHT = 64;
export const TAB_BAR_SIDE_MARGIN = 16;
/** Gap between the bar and the bottom safe-area inset. */
export const TAB_BAR_BOTTOM_MARGIN = 10;
/** Breathing room between the last scrolled content and the top edge of the bar. */
export const TAB_BAR_CLEARANCE = sawaaSpacing.md;

/** Bottom padding that keeps content clear of the floating bar for a given safe-area inset. */
export function getTabBarInset(bottomSafeInset: number): number {
  return TAB_BAR_HEIGHT + TAB_BAR_BOTTOM_MARGIN + TAB_BAR_CLEARANCE + bottomSafeInset;
}

/**
 * Bottom padding for scroll content on tab screens: the bar floats above the
 * scenes, so each scroll view adds this to its own bottom padding.
 */
export function useTabBarInset(): number {
  return getTabBarInset(useSafeAreaInsets().bottom);
}
