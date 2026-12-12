import { renderHook } from '@testing-library/react-native';

let mockBottom = 34;
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: mockBottom, left: 0, right: 0 }),
}));

import {
  getTabBarInset, TAB_BAR_BOTTOM_MARGIN, TAB_BAR_CLEARANCE, TAB_BAR_HEIGHT, useTabBarInset,
} from '../useTabBarInset';

describe('useTabBarInset', () => {
  it('adds bar height, bottom margin, clearance and the safe-area inset', () => {
    mockBottom = 34;
    const { result } = renderHook(() => useTabBarInset());
    expect(result.current).toBe(TAB_BAR_HEIGHT + TAB_BAR_BOTTOM_MARGIN + TAB_BAR_CLEARANCE + 34);
    expect(result.current).toBe(120);
  });

  it('works on devices without a home indicator', () => {
    mockBottom = 0;
    expect(renderHook(() => useTabBarInset()).result.current).toBe(86);
    expect(getTabBarInset(0)).toBe(86);
  });
});
