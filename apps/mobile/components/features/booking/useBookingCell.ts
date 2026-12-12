import { useReducedTransparency } from '@/hooks/useA11y';
import { getGlassRecipe, getSawaaColors, getSawaaRoles } from '@/theme/sawaa/tokens';
import { useTheme } from '@/theme/useTheme';

export interface BookingCellState {
  selected?: boolean;
  disabled?: boolean;
}

export interface BookingCellColors {
  backgroundColor: string;
  borderColor: string;
  /** Main text and icon color on the cell. */
  foreground: string;
  /** Secondary text color on the cell. */
  muted: string;
}

/**
 * Colors for a selectable cell inside a frost tile: `inset` glass when idle, the
 * `selection` role when chosen, the `disabled` recipe when unavailable. Reduce
 * transparency swaps the translucent fills for their opaque fallbacks.
 */
export function useBookingCell(): (state: BookingCellState) => BookingCellColors {
  const { scheme } = useTheme();
  const reduceTransparency = useReducedTransparency();
  const roles = getSawaaRoles(scheme);
  const inset = getGlassRecipe('inset', scheme);
  const off = getGlassRecipe('disabled', scheme);
  const secondary = getSawaaColors(scheme).ink[500];

  return ({ selected = false, disabled = false }) => {
    if (selected) {
      return {
        backgroundColor: roles.selection.fill,
        borderColor: roles.selection.fill,
        foreground: roles.selection.foreground,
        muted: roles.selection.foreground,
      };
    }
    if (disabled) {
      return {
        backgroundColor: reduceTransparency ? off.opaque : off.fill,
        borderColor: 'transparent',
        foreground: off.foreground,
        muted: off.foreground,
      };
    }
    return {
      backgroundColor: reduceTransparency ? inset.opaque : inset.fill,
      borderColor: (reduceTransparency ? inset.opaqueBorder : inset.border) ?? 'transparent',
      foreground: inset.foreground,
      muted: secondary,
    };
  };
}
