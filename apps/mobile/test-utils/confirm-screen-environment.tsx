// Register the native and visual substitutes before the booking screen loads.
import React from 'react';

jest.mock('react-native-moyasar-sdk/lib/module/specs/RTNSamsungPayNativeComponent.android', () => ({ SAMSUNG_PAY_BUTTON_COMPONENT_NAME: 'RTNSamsungPayButton' }));
jest.mock('react-native/Libraries/Settings/Settings', () => ({ __esModule: true, default: { get: (key: string) => key === 'AppleLanguages' ? ['en'] : 'en' } }));
jest.mock('react-native-webview', () => ({ WebView: 'WebView' }));

jest.mock('@/hooks/queries/useBookingOptions', () => ({
  useBookingOptions: () => ({ data: { options: [
    { durationOptionId: 'selected', deliveryType: 'ONLINE', durationMins: 60 },
    { durationOptionId: 'selected', deliveryType: 'IN_PERSON', durationMins: 45 },
  ] } }),
}));

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: { applePayMerchantId: 'merchant.test' } } } }));
jest.mock('@/modules/sawaa-payments', () => ({ canUseApplePay: () => true }));

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-native-reanimated', () => {
  const { View: NativeView } = require('react-native') as typeof import('react-native');
  const chain = { delay: () => chain, duration: () => chain, easing: () => chain };
  return { __esModule: true, default: { View: NativeView }, FadeInDown: chain, Easing: { out: () => undefined, cubic: undefined } };
});
jest.mock('lucide-react-native', () => {
  const { View: NativeView } = require('react-native') as typeof import('react-native');
  return { Calendar: NativeView, ChevronLeft: NativeView, ChevronRight: NativeView, Clock: NativeView, Video: NativeView, Stethoscope: NativeView, CreditCard: NativeView, Apple: NativeView, Banknote: NativeView, Building2: NativeView, UserRound: NativeView, Check: NativeView };
});
jest.mock('react-i18next', () => ({
  __esModule: true,
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string, options?: import('i18next').TOptions) => require('@/test-utils/translation').translatedTestMessage(key, 'en', options) }),
}));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ locale: 'en', isRTL: false, row: 'row', textAlign: 'left', writingDirection: 'ltr' }) }));
jest.mock('@/hooks/useA11y', () => ({ ...jest.requireActual('@/hooks/useA11y'), useReduceMotion: () => true }));
jest.mock('@/hooks/use-redux', () => ({ useAppSelector: (select: (state: { auth: { token: string | null; user: { id: string } | null } }) => unknown) => {
  const signedIn = (globalThis as { __mockSignedIn?: boolean }).__mockSignedIn === true;
  return select({ auth: { token: signedIn ? 'test-token' : null, user: signedIn ? { id: 'client-1' } : null } });
} }));
jest.mock('@/services/native-session-state', () => ({ getSessionEpoch: () => 1, isSessionCurrent: () => true }));

jest.mock('@/constants/config', () => ({ APP_SCHEME: 'sawa' }));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('@/services/api', () => ({}));
jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ theme: { colors: { primaryForeground: '#fff' } } }) }));
jest.mock('@/theme/sawaa/useSawaaColors', () => ({
  useSawaaColors: () => jest.requireActual('@/theme/sawaa/tokens').getSawaaColors('light'),
}));
jest.mock('@/theme/sawaa', () => {
  const { View: NativeView, Pressable, Text } = require('react-native') as typeof import('react-native');
  const actual = jest.requireActual('@/theme/sawaa');
  return {
    ...actual,
    AquaBackground: ({ children }: { children: React.ReactNode }) => <NativeView>{children}</NativeView>,
    sawaaRadius: { ...actual.sawaaRadius, xl: 24 }, sawaaSpacing: { ...actual.sawaaSpacing, md: 12 },
    withAlpha: (color: string) => color,
    PrimaryButton: ({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) =>
      <Pressable onPress={onPress} disabled={disabled}><Text>{label}</Text></Pressable>,
  };
});
jest.mock('@/theme/components/Glass', () => {
  const { Pressable } = require('react-native') as typeof import('react-native');
  // Forward onPress so option cards (payment methods) stay interactive in tests.
  return {
    Glass: ({ children, onPress }: { children: React.ReactNode; onPress?: () => void }) =>
      <Pressable onPress={onPress}>{children}</Pressable>,
  };
});

jest.mock('@/components/ui/EmptyState', () => {
  const { Text, Pressable } = require('react-native') as typeof import('react-native');
  return { EmptyState: ({ title, actionLabel, onAction }: { title: string; actionLabel?: string; onAction?: () => void }) => <><Text>{title}</Text>{onAction ? <Pressable onPress={onAction}><Text>{actionLabel}</Text></Pressable> : null}</> };
});
jest.mock('@/components/ui/FloatingActionBar', () => {
  const { View: NativeView } = require('react-native') as typeof import('react-native');
  return { FloatingActionBar: ({ children }: { children: React.ReactNode }) => <NativeView>{children}</NativeView> };
});
jest.mock('@/components/ui/Skeleton', () => {
  const { View: NativeView } = require('react-native') as typeof import('react-native');
  return { Skeleton: NativeView };
});
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
jest.mock('@/lib/navigation', () => ({ goBackOrHome: jest.fn() }));
jest.mock('expo-haptics', () => ({ notificationAsync: jest.fn(), selectionAsync: jest.fn(), impactAsync: jest.fn(), NotificationFeedbackType: { Success: 'success' }, ImpactFeedbackStyle: { Light: 'light' } }));
