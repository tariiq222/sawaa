import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

// "Try again" on the success screen re-enters this screen with the existing
// bookingId + invoiceId. Paying again must reuse that booking's invoice: a new
// create would hit the backend's overlapping-appointment conflict for the
// same slot.
let mockCapabilityError = false;
let mockCapabilityEnabled = true;
const mockCapabilityRefetch = jest.fn();
const mockReplace = jest.fn();
const mockBookingCreate = jest.fn();
const mockGetBooking = jest.fn();
const mockInitPayment = jest.fn();
const mockOpenAuthSession = jest.fn();
// Stable identities: the screen's resume effect depends on router and params.
const mockPush = jest.fn();
const mockRouter = { replace: mockReplace, push: mockPush, back: jest.fn() };
const mockParams: Record<string, string> = { bookingId: 'booking-1', invoiceId: 'invoice-1', amount: '45000', currency: 'SAR' };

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
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: (...args: unknown[]) => mockOpenAuthSession(...args) }));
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
jest.mock('@/hooks/queries', () => ({ useBankTransferSettings: () => ({ data: undefined }) }));
jest.mock('@/features/payments/native-payment-capabilities', () => ({ useNativePaymentCapabilities: () => ({ enabled: mockCapabilityEnabled && !mockCapabilityError, applePayAvailable: false, isLoading: false, isError: mockCapabilityError, refetch: mockCapabilityRefetch }) }), { virtual: true });
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string, options?: import('i18next').TOptions) => require('@/test-utils/translation').translatedTestMessage(key, 'en', options) }) }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn().mockResolvedValue(null),
    setItem: jest.fn().mockResolvedValue(undefined),
    removeItem: jest.fn().mockResolvedValue(undefined),
  },
}));
jest.mock('@/services/client/bookings', () => ({
  clientBookingsService: {
    create: (...args: unknown[]) => mockBookingCreate(...args),
    getById: (...args: unknown[]) => mockGetBooking(...args),
  },
}));
jest.mock('@/services/client/payments', () => ({
  clientPaymentsService: { initPayment: (...args: unknown[]) => mockInitPayment(...args) },
}));

const mockInvalidate = jest.fn();
const mockSavePending = jest.fn();
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }));
jest.mock('@/hooks/queries/invalidateClientBookingResources', () => ({
  invalidateClientBookingResources: (...args: unknown[]) => mockInvalidate(...args),
}));
jest.mock('@/features/booking/payment-resume-state', () => ({
  ...jest.requireActual('@/features/booking/payment-resume-state'),
  savePendingBookingCheckout: (...args: unknown[]) => mockSavePending(...args),
}));

import BookingPaymentScreen from '../payment';

beforeEach(() => {
  jest.clearAllMocks();
  mockSavePending.mockReset().mockResolvedValue(undefined);
  mockCapabilityError = false;
  mockCapabilityEnabled = true;
  for (const key of Object.keys(mockParams)) delete mockParams[key];
  Object.assign(mockParams, { bookingId: 'booking-1', invoiceId: 'invoice-1', amount: '45000', currency: 'SAR' });
  mockGetBooking.mockReset().mockResolvedValue({ id: 'booking-1', invoiceId: 'invoice-1', status: 'pending' });
});

describe('booking payment retry for an existing booking', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetBooking.mockResolvedValue({
      id: 'booking-1',
      invoiceId: 'invoice-1',
      status: 'pending',
      branchId: 'branch-1',
      employeeId: 'employee-1',
      serviceId: 'service-1',
      scheduledAt: '2026-10-01T10:00:00.000Z',
      deliveryType: 'IN_PERSON',
    });
    mockInitPayment.mockResolvedValue({ paymentId: 'payment-1', redirectUrl: 'https://checkout.example/pay' });
    mockOpenAuthSession.mockResolvedValue({ type: 'cancel' });
  });

  it('pays the existing invoice without creating a new booking', async () => {
    const screen = render(<BookingPaymentScreen />);
    await waitFor(() => expect(mockGetBooking).toHaveBeenCalledWith('booking-1'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Pay 450.00 SAR' })).toBeEnabled());

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Pay 450.00 SAR' }));
    });

    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
    expect(mockBookingCreate).not.toHaveBeenCalled();
    expect(mockInitPayment).not.toHaveBeenCalled();
    expect(mockOpenAuthSession).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/(client)/payments/native-checkout',
      params: {
        bookingId: 'booking-1',
        invoiceId: 'invoice-1',
        method: 'ONLINE_CARD',
      },
    });
  });
});

it('offers an in-place capability retry for an online-only invoice', async () => {
  mockCapabilityError = true;
  const screen = render(<BookingPaymentScreen />);
  await waitFor(() => expect(screen.getByText('Could not load payment methods')).toBeTruthy());
  fireEvent.press(screen.getByText('Retry'));
  expect(mockCapabilityRefetch).toHaveBeenCalled();
  mockCapabilityError = false;
  screen.rerender(<BookingPaymentScreen />);
  await waitFor(() => expect(screen.getByTestId('booking-payment-submit')).not.toBeDisabled());
  expect(screen.queryByText('Could not load payment methods')).toBeNull();
});

it('explains an overlap on the payment screen and lets the client view existing appointments', async () => {
  for (const key of Object.keys(mockParams)) delete mockParams[key];
  Object.assign(mockParams, { branchId: 'branch-1', employeeId: 'employee-1', serviceId: 'service-1', scheduledAt: '2026-10-01T10:00:00.000Z', amount: '45000' });
  mockBookingCreate.mockRejectedValueOnce({ response: { status: 409, data: { message: 'Client already has an overlapping appointment' } } });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  try {
    const screen = render(<BookingPaymentScreen />);
    await waitFor(() => expect(screen.getByTestId('booking-payment-submit')).not.toBeDisabled());
    await act(async () => { fireEvent.press(screen.getByTestId('booking-payment-submit')); });
    const [, message, buttons] = alert.mock.calls.at(-1)!;
    expect(message).toContain('My appointments');
    expect(message).not.toContain('Client already has');
    buttons!.find((button) => /appointments/i.test(button.text ?? ''))!.onPress!();
    expect(mockPush).toHaveBeenCalledWith('/(client)/(tabs)/appointments');
    expect(mockReplace).not.toHaveBeenCalled();
  } finally { alert.mockRestore(); }
});

it('explains invalid checkout and safely retries the same booking read without a purchase', async () => {
  mockGetBooking.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ id: 'booking-1', invoiceId: 'invoice-1', status: 'pending' });
  const screen = render(<BookingPaymentScreen />);
  await waitFor(() => expect(screen.getByText('Cannot continue checkout')).toBeTruthy());
  expect(screen.getByTestId('booking-payment-submit')).toBeDisabled();
  fireEvent.press(screen.getByText('Try again'));
  await waitFor(() => expect(screen.getByTestId('booking-payment-submit')).not.toBeDisabled());
  expect(mockBookingCreate).not.toHaveBeenCalled();
  expect(mockInitPayment).not.toHaveBeenCalled();
});

it('explains when no payment methods are available', async () => {
  mockCapabilityError = false;
  // Capabilities are disabled independently from network failure.
  mockCapabilityEnabled = false;
  const screen = render(<BookingPaymentScreen />);
  await waitFor(() => expect(screen.getByText('No payment methods are currently available')).toBeTruthy());
  expect(screen.getByTestId('booking-payment-submit')).toBeDisabled();
  mockCapabilityEnabled = true;
});

it('does not offer a read retry that could re-enable creation after a failed booking write', async () => {
  for (const key of Object.keys(mockParams)) delete mockParams[key];
  Object.assign(mockParams, { serviceId: 'service-1', employeeId: 'employee-1', branchId: 'branch-1', scheduledAt: '2026-10-01T10:00:00.000Z' });
  mockBookingCreate.mockRejectedValueOnce(new Error('timeout'));
  const screen = render(<BookingPaymentScreen />);
  await waitFor(() => expect(screen.getByTestId('booking-payment-submit')).not.toBeDisabled());
  await act(async () => fireEvent.press(screen.getByTestId('booking-payment-submit')));
  expect(screen.getByText('Cannot continue checkout')).toBeTruthy();
  expect(screen.queryByText('Try again')).toBeNull();
  expect(screen.getByTestId('booking-payment-submit')).toBeDisabled();
  expect(mockBookingCreate).toHaveBeenCalledTimes(1);
});

it('keeps the created booking and continues to payment when saving the resume record fails', async () => {
  for (const key of Object.keys(mockParams)) delete mockParams[key];
  Object.assign(mockParams, { serviceId: 'service-1', employeeId: 'employee-1', branchId: 'branch-1', scheduledAt: '2026-10-01T10:00:00.000Z', amount: '45000', currency: 'SAR' });
  mockBookingCreate.mockResolvedValue({ id: 'booking-9', invoiceId: 'invoice-9' });
  mockSavePending.mockRejectedValue(new Error('storage full'));
  const screen = render(<BookingPaymentScreen />);
  await waitFor(() => expect(screen.getByTestId('booking-payment-submit')).not.toBeDisabled());
  await act(async () => fireEvent.press(screen.getByTestId('booking-payment-submit')));
  expect(mockBookingCreate).toHaveBeenCalledTimes(1);
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Cannot continue checkout')).toBeNull();
  expect(mockReplace).toHaveBeenCalledWith({
    pathname: '/(client)/payments/native-checkout',
    params: { bookingId: 'booking-9', invoiceId: 'invoice-9', method: 'ONLINE_CARD' },
  });
  // A second tap (e.g. after returning to this screen) reuses the same booking.
  await act(async () => fireEvent.press(screen.getByTestId('booking-payment-submit')));
  expect(mockBookingCreate).toHaveBeenCalledTimes(1);
  expect(mockReplace).toHaveBeenCalledTimes(2);
});

it('never shows a zero pay amount when the amount param is missing', async () => {
  delete mockParams.amount;
  const screen = render(<BookingPaymentScreen />);
  await waitFor(() => expect(screen.getByTestId('booking-payment-submit')).not.toBeDisabled());
  expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy();
  expect(screen.queryByText(/0\.00/)).toBeNull();
  expect(screen.queryByText(/^Total/)).toBeNull();
});
