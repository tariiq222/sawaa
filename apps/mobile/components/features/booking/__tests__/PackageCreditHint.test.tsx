import React from 'react';
import { render } from '@testing-library/react-native';
import { PackageCreditHint } from '../PackageCreditHint';
import { creditPurchase, visitTarget } from '@/test-utils/package-credit';

const mockPurchases = jest.fn();
jest.mock('@/hooks/queries', () => ({ usePackagePurchases: () => mockPurchases() }));
jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => true, useReducedTransparency: () => true, useIncreasedContrast: () => false }));
jest.mock('@/theme/components/Glass', () => ({ Glass: require('react-native').View }));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ isRTL: false, locale: 'en', row: 'row' }) }));
jest.mock('@/theme/sawaa/useSawaaColors', () => ({ useSawaaColors: () => require('@/theme/sawaa/tokens').getSawaaColors('light') }));
jest.mock('@/theme/sawaa', () => jest.requireActual('@/theme/sawaa/tokens'));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string, args?: { count?: number }) =>
  require('@/test-utils/translation').translatedTestMessage(key, 'en', args) }) }));

it('only displays eligible balances and drops cached suggestions on an error or changed visit', () => {
  const data = [creditPurchase(), creditPurchase({ durationMinsSnapshot: 30 }, { id: 'short', packageNameEn: 'Short package' })];
  mockPurchases.mockReturnValue({ data });
  const view = render(<PackageCreditHint disabled={false} onConfirm={jest.fn()} target={visitTarget} />);
  expect(view.getByText('Family package')).toBeTruthy();
  expect(view.queryByText('Short package')).toBeNull();
  view.rerender(<PackageCreditHint disabled={false} onConfirm={jest.fn()} target={{ ...visitTarget, deliveryType: 'IN_PERSON' }} />);
  expect(view.toJSON()).toBeNull();
  mockPurchases.mockReturnValue({ isError: true, data });
  view.rerender(<PackageCreditHint disabled={false} onConfirm={jest.fn()} target={visitTarget} />);
  expect(view.toJSON()).toBeNull();
});
