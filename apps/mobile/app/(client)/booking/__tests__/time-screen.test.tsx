import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockPush = jest.fn();
let mockHeaderProps: unknown;
let mockExtraSlot = false;
let mockIsRTL = false;
let mockOptions = [
  { deliveryType: 'IN_PERSON', durationOptionId: 'd1', durationMins: 45, price: 30000, currency: 'SAR', label: null },
  { deliveryType: 'ONLINE', durationOptionId: 'd2', durationMins: 30, price: 20000, currency: 'SAR', label: 'Video' },
];

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ clinicId: 'c1', serviceId: 's1', employeeId: 'e1', steps: '4' }),
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-native-reanimated', () => {
  const { View: NativeView } = require('react-native') as typeof import('react-native');
  const chain = { delay: () => chain, duration: () => chain, easing: () => chain };
  return { __esModule: true, default: { View: NativeView }, FadeInDown: chain, Easing: { out: () => undefined, cubic: undefined } };
});
jest.mock('lucide-react-native', () => {
  const { View: NativeView } = require('react-native') as typeof import('react-native');
  return { Building2: NativeView, Check: NativeView, ChevronLeft: NativeView, ChevronRight: NativeView, Video: NativeView };
});
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, vars?: { count?: string }) => (key === 'booking.minutes' ? `${vars?.count} min` : key),
  }),
}));
jest.mock('@/hooks/useDir', () => ({
  useDir: () => ({ locale: mockIsRTL ? 'ar' : 'en', isRTL: mockIsRTL, row: 'row', textAlign: 'left', writingDirection: 'ltr' }),
}));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => true, useReducedTransparency: () => false, useIncreasedContrast: () => false }));
jest.mock('@/hooks/use-redux', () => ({ useAppSelector: () => true }));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
jest.mock('@/lib/navigation', () => ({ goBackOrHome: jest.fn() }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(), impactAsync: jest.fn(), ImpactFeedbackStyle: { Light: 'light' } }));
jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('@/theme/sawaa/useSawaaColors', () => ({
  useSawaaColors: () => jest.requireActual('@/theme/sawaa/tokens').getSawaaColors('light'),
}));
jest.mock('@/theme/sawaa', () => {
  const { View: NativeView } = require('react-native') as typeof import('react-native');
  const actual = jest.requireActual('@/theme/sawaa');
  return { ...actual, AquaBackground: ({ children }: { children: React.ReactNode }) => <NativeView>{children}</NativeView>, withAlpha: (c: string) => c };
});
jest.mock('@/theme/components/Glass', () => {
  const { Pressable } = require('react-native') as typeof import('react-native');
  return { Glass: ({ children, onPress }: { children: React.ReactNode; onPress?: () => void }) => <Pressable onPress={onPress}>{children}</Pressable> };
});
jest.mock('@/components/ui/SectionHeader', () => {
  const { Text } = require('react-native') as typeof import('react-native');
  return { SectionHeader: ({ title }: { title: string }) => <Text>{title}</Text> };
});
jest.mock('@/components/ui/EmptyState', () => ({ EmptyState: () => null }));
jest.mock('@/components/ui/Skeleton', () => ({ Skeleton: () => null }));
jest.mock('@/components/features/booking/BookingStepHeader', () => ({
  BookingStepHeader: (props: unknown) => { mockHeaderProps = props; return null; },
}));
jest.mock('@/components/features/booking/BookingPractitionerTile', () => ({ BookingPractitionerTile: () => null }));
jest.mock('@/components/features/booking/DaySelector', () => ({ DaySelector: () => null }));
jest.mock('@/features/booking/use-appointment-times', () => ({
  useAppointmentTimes: () => ({
    dates: ['2026-10-02'], date: '2026-10-02', branchId: 'b1', chooseDay: jest.fn(),
    groups: mockOptions.map(option => ({
      option, slots: [{ startTime: '2026-10-02T10:00:00.000Z', endTime: '2026-10-02T10:45:00.000Z' },
        ...(mockExtraSlot && option.durationMins === 60 ? [{ startTime: '2026-10-02T11:00:00.000Z', endTime: '2026-10-02T12:00:00.000Z' }] : [])],
      loading: false, failed: false, retry: jest.fn(),
    })),
  }),
}));
jest.mock('@/features/booking/booking-options', () => ({
  toMobileDeliveryType: (type: string) => (type === 'ONLINE' ? 'online' : 'in_person'),
}));

import BookingTypeScreen from '../[serviceId]';

let queryClient: QueryClient;
function wrapper({ children }: React.PropsWithChildren) { return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>; }
afterEach(() => queryClient.clear());
describe('BookingTypeScreen', () => {
  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    mockPush.mockClear();
    mockExtraSlot = false;
    mockIsRTL = false;
    mockOptions = [
      { deliveryType: 'IN_PERSON', durationOptionId: 'd1', durationMins: 45, price: 30000, currency: 'SAR', label: null },
      { deliveryType: 'ONLINE', durationOptionId: 'd2', durationMins: 30, price: 20000, currency: 'SAR', label: 'Video' },
    ];
  });

  it('titles options by visit type with localized minutes and the backend label', async () => {
    const screen = render(<BookingTypeScreen />, { wrapper });
    await waitFor(() => expect(screen.getByText('booking.inPerson')).toBeTruthy());
    expect(screen.getByText('45 min')).toBeTruthy();
    expect(screen.getByText('booking.online')).toBeTruthy();
    expect(screen.getByText('30 min · Video')).toBeTruthy();
    expect(mockHeaderProps).toMatchObject({ step: 3, total: 4, title: 'booking.chooseAppointment' });
  });

  it('keeps a readable currency label with the riyal mark and leaves other currencies alone', () => {
    mockOptions[1].currency = 'USD';
    const view = render(<BookingTypeScreen />, { wrapper });
    expect(view.getByLabelText('300.00 SAR')).toBeTruthy();
    expect(view.getByText('200.00 USD')).toBeTruthy();
    expect(view.getAllByTestId('riyal-mark')).toHaveLength(1);
  });

  it('uses Arabic-Indic digits for minutes in RTL', async () => {
    mockIsRTL = true;
    const screen = render(<BookingTypeScreen />, { wrapper });
    await waitFor(() => expect(screen.getByText('٤٥ min')).toBeTruthy());
  });

  it('shows a shared time once and requires an explicit choice between delivery modes', async () => {
    const screen = render(<BookingTypeScreen />, { wrapper });
    await waitFor(() => expect(screen.getByText('booking.inPerson')).toBeTruthy());
    expect(screen.getAllByText('1:00 PM')).toHaveLength(1);
    fireEvent.press(screen.getByText('1:00 PM'));
    expect(mockPush).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: /booking.online/ }));
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(client)/booking/confirm',
      params: { steps: '4', clinicId: 'c1', employeeId: 'e1', serviceId: 's1', branchId: 'b1',
        deliveryType: 'online', durationOptionId: 'd2', chargedPrice: '20000', currency: 'SAR',
        scheduledAt: '2026-10-02T10:00:00.000Z' },
    });
  });

  it('groups overlapping 60 and 90 minute clinic sessions without treating them as the same quote', () => {
    mockExtraSlot = true;
    mockOptions = [
      { ...mockOptions[0], durationMins: 90, price: 80000, durationOptionId: 'long' },
      { ...mockOptions[0], durationMins: 60, price: 40000, durationOptionId: 'short' },
    ];
    const screen = render(<BookingTypeScreen />, { wrapper });
    expect(screen.getAllByText('booking.inPerson')).toHaveLength(1);
    expect(screen.getAllByText('1:00 PM')).toHaveLength(1);
    fireEvent.press(screen.getByText('1:00 PM'));
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByText('booking.chooseDuration')).toBeTruthy();
    fireEvent.press(screen.getByText('90 min'));
    expect(mockPush.mock.calls[0][0].params).toMatchObject({
      durationOptionId: 'long', chargedPrice: '80000', scheduledAt: '2026-10-02T10:00:00.000Z',
    });
    fireEvent.press(screen.getByText('2:00 PM'));
    expect(mockPush.mock.calls[1][0].params).toMatchObject({
      durationOptionId: 'short', chargedPrice: '40000', scheduledAt: '2026-10-02T11:00:00.000Z',
    });
  });

  it('drops a backend label that only repeats the duration, in Latin or Arabic-Indic digits', async () => {
    mockIsRTL = true;
    mockOptions = [
      { deliveryType: 'IN_PERSON', durationOptionId: 'd1', durationMins: 60, price: 30000, currency: 'SAR', label: '60 دقيقة' },
      { deliveryType: 'ONLINE', durationOptionId: 'd2', durationMins: 30, price: 20000, currency: 'SAR', label: '٣٠ دقيقة' },
    ];
    const screen = render(<BookingTypeScreen />, { wrapper });
    await waitFor(() => expect(screen.getByText('٦٠ min')).toBeTruthy());
    expect(screen.getByText('٣٠ min')).toBeTruthy();
    expect(screen.queryByText(/·/)).toBeNull();
  });
});
