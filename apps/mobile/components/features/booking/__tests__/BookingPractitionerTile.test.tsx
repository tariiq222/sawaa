import React from 'react';
import { Image } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { BookingPractitionerTile } from '../BookingPractitionerTile';

jest.mock('expo-router', () => ({ useRouter: () => ({}) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useDir', () => ({
  useDir: () => ({ isRTL: false, row: 'row', textAlign: 'left', locale: 'en', writingDirection: 'ltr' }),
}));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('@/hooks/queries', () => ({
  useTherapists: () => ({ data: [
    { id: 'a', nameEn: 'Sara Ali', publicImageUrl: 'https://example.com/sara.jpg' },
    { id: 'b', nameEn: 'Huda Salem', publicImageUrl: null },
  ] }),
  usePublicCatalog: () => ({ data: undefined }),
  useCatalogDepartments: () => ({ data: undefined }),
}));

it('uses the selected public portrait and falls back to the correct initials on failure or change', () => {
  const view = render(<BookingPractitionerTile employeeId="a" />);
  const portrait = view.UNSAFE_getByType(Image);
  expect(portrait.props.source).toEqual({ uri: 'https://example.com/sara.jpg' });
  fireEvent(portrait, 'error');
  expect(view.getByText('S A', { includeHiddenElements: true })).toBeTruthy();
  view.rerender(<BookingPractitionerTile employeeId="b" />);
  expect(view.UNSAFE_queryByType(Image)).toBeNull();
  expect(view.getByText('H S', { includeHiddenElements: true })).toBeTruthy();
  expect(view.queryByText('Sara Ali')).toBeNull();
});

it('does not show a substitute face while the requested practitioner is unavailable', () => {
  expect(render(<BookingPractitionerTile employeeId="missing" />).toJSON()).toBeNull();
});
