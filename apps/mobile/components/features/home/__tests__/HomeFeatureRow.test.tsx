import React from 'react';
import { Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { HomeFeatureRow } from '../HomeFeatureRow';

let mockWidth = 375;
let mockScale = 1;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true, default: () => ({ width: mockWidth, fontScale: mockScale }),
}));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ isRTL: false, locale: 'en', row: 'row', textAlign: 'left' }) }));
jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: 'light' }) }));

it('keeps the image at standard size and frees its space for enlarged text on a compact phone', () => {
  mockWidth = 375;
  mockScale = 1;
  const hero = <HomeFeatureRow><Text>Family and psychological counseling</Text></HomeFeatureRow>;
  const view = render(hero);
  expect(view.getByTestId('home-feature-photo')).toBeTruthy();
  mockScale = 1.35;
  view.rerender(<HomeFeatureRow><Text>Family and psychological counseling</Text></HomeFeatureRow>);
  expect(view.queryByTestId('home-feature-photo')).toBeNull();
  expect(view.getByText('Family and psychological counseling')).toBeTruthy();
});
