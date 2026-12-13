import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('@/hooks/use-redux', () => ({
  useAppSelector: (selector: (state: { auth: { user: null } }) => unknown) =>
    selector({ auth: { user: null } }),
}));
jest.mock('@/hooks/useUnreadCount', () => ({ useUnreadCount: () => ({ count: 0 }) }));
jest.mock('@/hooks/useDir', () => ({
  useDir: () => ({ locale: 'en', isRTL: false }),
}));
jest.mock('@/components/ui/AppIcon', () => ({ AppIcon: () => null }));
jest.mock('@/theme/ThemeProvider', () => ({
  useTheme: () => ({ scheme: 'light' }),
}));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
jest.mock('@/theme/components/Glass', () => ({
  Glass: ({ children, onPress, accessibilityLabel, accessibilityRole }: {
    children: React.ReactNode;
    onPress?: () => void;
    accessibilityLabel?: string;
    accessibilityRole?: 'button';
  }) => {
    const { Pressable } = jest.requireActual('react-native');
    return (
      <Pressable onPress={onPress} accessibilityLabel={accessibilityLabel} accessibilityRole={accessibilityRole}>
        {children}
      </Pressable>
    );
  },
}));

// Deliberately NOT mocking react-i18next: these labels must come from the real
// locale files, so a key that exists only in a test double fails here instead of
// silently shipping as a raw "some.key" accessibility label.
import i18n from '@/i18n';
import { HomeTopBar } from '../HomeTopBar';

describe('HomeTopBar', () => {
  beforeEach(() => mockPush.mockClear());

  it.each([
    ['en', 'Notifications'],
    ['ar', 'الإشعارات'],
  ])('shows the date, greeting and a labelled bell for clients in %s', async (language, notifications) => {
    await act(async () => { await i18n.changeLanguage(language as string); });
    const { getByRole, getByText } = render(<HomeTopBar f600="System" dateLabel="Wednesday 30 September" greeting="Good evening, Amal" />);

    expect(getByText('Wednesday 30 September')).toBeTruthy();
    expect(getByText('Good evening, Amal')).toBeTruthy();
    fireEvent.press(getByRole('button', { name: notifications as string }));
    expect(mockPush).toHaveBeenCalledWith('/(client)/notifications');
  });

  it('combines guest sign-in and preferences in one account entry', async () => {
    await act(async () => { await i18n.changeLanguage('ar'); });
    const { getByRole, getByText, queryByRole } = render(<HomeTopBar f600="System" isClient={false} />);
    expect(getByText('مركز سواء للإرشاد الأسري')).toBeTruthy();
    expect(queryByRole('button', { name: 'الإشعارات' })).toBeNull();
    expect(queryByRole('button', { name: 'تسجيل الدخول' })).toBeNull();
    fireEvent.press(getByRole('button', { name: 'حسابي' }));
    expect(mockPush).toHaveBeenCalledWith('/guest-account');
  });
});
