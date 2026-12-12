import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

// Two methods are available (card + bank transfer): the first starts selected,
// pressing the other moves the selection, and the pay handler follows it.
const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockRouter = { replace: mockReplace, push: mockPush, back: jest.fn() };
const mockParams: Record<string, string> = { bookingId: 'booking-1', invoiceId: 'invoice-1', amount: '45000', currency: 'SAR' };
const mockBankSettings = {
  enabled: true,
  accounts: [{ id: 'bank-1', label: 'Main', bankName: 'Bank', beneficiaryName: 'Sawa', iban: 'SA0380000000608010167519' }],
};

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => mockRouter,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-native-reanimated', () => {
  const { View: NativeView } = require('react-native') as typeof import('react-native');
  const chain = { delay: () => chain, duration: () => chain, easing: () => chain };
  return { __esModule: true, default: { View: NativeView }, FadeInDown: chain, Easing: { out: () => undefined, cubic: undefined } };
});
jest.mock('lucide-react-native', () => {
  const { View: NativeView } = require('react-native') as typeof import('react-native');
  return { CircleAlert: NativeView, Apple: NativeView, Banknote: NativeView, Check: NativeView, ChevronLeft: NativeView, ChevronRight: NativeView, CreditCard: NativeView };
});
jest.mock('expo-linear-gradient', () => {
  const { View: NativeView } = require('react-native') as typeof import('react-native');
  return { LinearGradient: NativeView };
});
jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(),
  selectionAsync: jest.fn(),
  NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('@/theme/sawaa/useSawaaColors', () => ({
  useSawaaColors: () => jest.requireActual('@/theme/sawaa/tokens').getSawaaColors('light'),
}));
jest.mock('@/theme/useTheme', () => ({
  useTheme: () => ({ theme: { colors: { primaryFill: '#000', primaryForeground: '#fff', primaryGradient: ['#000', '#111'] } } }),
}));
jest.mock('@/theme/sawaa', () => {
  const { View: NativeView } = require('react-native') as typeof import('react-native');
  return {
    AquaBackground: NativeView,
    sawaaRadius: { pill: 999, xl: 24, md: 12 },
    sawaaSpacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, '2xl': 32 },
    sawaaType: { heading: { fontSize: 24, lineHeight: 30 }, body: { fontSize: 14, lineHeight: 20 }, micro: { fontSize: 11, lineHeight: 14 }, caption: { fontSize: 12, lineHeight: 16 } },
    withAlpha: (color: string) => color,
  };
});
jest.mock('@/theme/components/Glass', () => {
  const { View: NativeView } = require('react-native') as typeof import('react-native');
  return { Glass: NativeView };
});
jest.mock('@/components/ui/BackButton', () => {
  const { View: NativeView } = require('react-native') as typeof import('react-native');
  return { BackButton: NativeView };
});
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ locale: 'en', isRTL: false, row: 'row', textAlign: 'left', alignStart: 'flex-start', writingDirection: 'ltr' }) }));
jest.mock('@/hooks/useA11y', () => ({ ...jest.requireActual('@/hooks/useA11y'), useReduceMotion: () => true }));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
jest.mock('@/constants/config', () => ({ APP_SCHEME: 'sawa' }));
jest.mock('@/hooks/use-redux', () => ({
  useAppSelector: (selector: (state: unknown) => unknown) => selector({ auth: { user: { id: 'user-1' } } }),
}));
jest.mock('@/hooks/queries', () => ({ useBankTransferSettings: () => ({ data: mockBankSettings }) }));
jest.mock('@/features/payments/native-payment-capabilities', () => ({ useNativePaymentCapabilities: () => ({ enabled: true, applePayAvailable: false, isLoading: false, isError: false, refetch: jest.fn() }) }), { virtual: true });
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string, options?: import('i18next').TOptions) => require('@/test-utils/translation').translatedTestMessage(key, 'en', options) }) }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn().mockResolvedValue(null),
    setItem: jest.fn().mockResolvedValue(undefined),
    removeItem: jest.fn().mockResolvedValue(undefined),
  },
}));
const mockGetBooking = jest.fn();
jest.mock('@/services/client/bookings', () => ({
  clientBookingsService: { create: jest.fn(), getById: (...args: unknown[]) => mockGetBooking(...args) },
}));
jest.mock('@/services/client/payments', () => ({ clientPaymentsService: { initPayment: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }));
jest.mock('@/hooks/queries/invalidateClientBookingResources', () => ({ invalidateClientBookingResources: jest.fn() }));
jest.mock('@/features/booking/payment-resume-state', () => ({
  ...jest.requireActual('@/features/booking/payment-resume-state'),
  savePendingBookingCheckout: jest.fn().mockResolvedValue(undefined),
}));

import BookingPaymentScreen from '../payment';

beforeEach(() => {
  jest.clearAllMocks();
  mockGetBooking.mockReset().mockResolvedValue({ id: 'booking-1', invoiceId: 'invoice-1', status: 'pending' });
});

it('moves the selected payment method on press and pays with the newly selected one', async () => {
  const screen = render(<BookingPaymentScreen />);
  await waitFor(() => expect(screen.getByTestId('booking-payment-submit')).not.toBeDisabled());

  const card = screen.getByRole('radio', { name: 'Cards' });
  const bank = screen.getByRole('radio', { name: 'Bank transfer' });
  expect(card).toHaveProp('accessibilityState', { selected: true, checked: true });
  expect(bank).toHaveProp('accessibilityState', { selected: false, checked: false });

  fireEvent.press(bank);
  expect(screen.getByRole('radio', { name: 'Bank transfer' })).toHaveProp('accessibilityState', { selected: true, checked: true });
  expect(screen.getByRole('radio', { name: 'Cards' })).toHaveProp('accessibilityState', { selected: false, checked: false });

  await act(async () => { fireEvent.press(screen.getByTestId('booking-payment-submit')); });
  await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(1));
  expect(mockReplace).toHaveBeenCalledWith({
    pathname: '/(client)/booking/bank-transfer',
    params: { invoiceId: 'invoice-1', amount: '45000', bookingId: 'booking-1' },
  });
});
