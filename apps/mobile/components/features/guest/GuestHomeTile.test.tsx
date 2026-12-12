import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ isRTL: false, row: 'row', textAlign: 'left', alignStart: 'flex-start', locale: 'en', writingDirection: 'ltr' }) }));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => false, useReducedTransparency: () => false, useIncreasedContrast: () => false }));
jest.mock('@/theme/ThemeProvider', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));

import { GuestHomeTile } from './GuestHomeTile';

it('shows the counseling offer and starts booking without login', () => {
  const onBook = jest.fn();
  const view = render(<GuestHomeTile onBook={onBook} />);
  expect(view.getByText('home.counselingTitle')).toBeTruthy();
  fireEvent.press(view.getByRole('button', { name: 'home.bookNow' }));
  expect(onBook).toHaveBeenCalledTimes(1);
});
