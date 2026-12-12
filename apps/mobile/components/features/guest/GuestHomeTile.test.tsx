import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ isRTL: false, row: 'row', textAlign: 'left', alignStart: 'flex-start', locale: 'en', writingDirection: 'ltr' }) }));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => false, useReducedTransparency: () => false, useIncreasedContrast: () => false }));
jest.mock('@/theme/ThemeProvider', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));

import { GuestHomeTile } from './GuestHomeTile';

it('shows the welcome line and one sign-in action', () => {
  const onSignIn = jest.fn();
  const view = render(<GuestHomeTile onSignIn={onSignIn} />);
  expect(view.getByText('guest.homeWelcome')).toBeTruthy();
  fireEvent.press(view.getByRole('button', { name: 'guest.signInOrRegister' }));
  expect(onSignIn).toHaveBeenCalledTimes(1);
});
