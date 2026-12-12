import React from 'react';
import { act, fireEvent, render, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppointmentTimes } from '@/components/features/booking/AppointmentTimes';
import { useAppointmentTimes } from '../use-appointment-times';

jest.mock('@/components/ui/Skeleton', () => ({ Skeleton: () => null }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true, default: { View: require('react-native').View },
  Easing: { out: () => null, cubic: () => null },
}));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn() }));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ isRTL: false, locale: 'en', textAlign: 'left', row: 'row', writingDirection: 'ltr' }) }));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => true, useReducedTransparency: () => false, useIncreasedContrast: () => false }));
jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));

const mockDays = jest.fn();
const mockSlots = jest.fn();
const mockPrices = jest.fn();
const mockBranches = jest.fn();
jest.mock('@/services/client/branches', () => ({ publicBranchesService: { list: () => mockBranches() } }));
jest.mock('@/services/client/employees', () => ({ publicEmployeesService: {
  getAvailableDays: (p: unknown) => mockDays(p), getSlots: (p: unknown) => mockSlots(p),
} }));
jest.mock('@/services/client', () => ({ publicEmployeesService: {} }));
jest.mock('@/services/api', () => ({ get: () => mockPrices() }));

const day1 = '2026-12-13', day2 = '2026-12-14';
const visit = { durationOptionId: 'long', deliveryType: 'IN_PERSON', price: 40000, currency: 'SAR', durationMins: 60, label: null };
const video = { ...visit, deliveryType: 'ONLINE', price: 23000 };
const request = { employeeId: 'person', serviceId: 'session' };
const slot = { startTime: day2 + 'T07:00:00Z', endTime: day2 + 'T08:00:00Z' };
let client: QueryClient;
function wrapper({ children }: React.PropsWithChildren) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, staleTime: Infinity } } });
  jest.clearAllMocks();
  mockBranches.mockResolvedValue([{ id: 'other' }, { id: 'main', isMain: true }]);
  mockPrices.mockResolvedValue({ data: { options: [visit, video], disabledDeliveryTypes: [] } });
  mockDays.mockImplementation(({ deliveryType }) => Promise.resolve([
    { date: day1, hasSlots: deliveryType === 'online' }, { date: day2, hasSlots: true },
  ]));
  mockSlots.mockImplementation(({ date }) => Promise.resolve([{ startTime: date+'T07:00:00Z', endTime: date+'T08:00:00Z' }]));
});
afterEach(() => client.clear());

it('starts at the earliest offered date and separates identical clock times by price and channel', async () => {
  const { result } = renderHook(() => useAppointmentTimes(request), { wrapper });
  await waitFor(() => expect(result.current.groups[0]?.slots).toHaveLength(1));
  expect(result.current.date).toBe(day1);
  expect(result.current.groups.map(g => g.option)).toEqual([video]);
  expect(mockSlots).toHaveBeenCalledWith(expect.objectContaining({ ...request, durationOptionId: 'long',
    branchId: 'main', deliveryType: 'online', durationMins: 60, date: day1 }));
  act(() => result.current.chooseDay(day2));
  await waitFor(() => expect(result.current.groups.every(g => g.slots.length === 1)).toBe(true));
  expect(result.current.groups.map(g => g.option.price)).toEqual([40000, 23000]);
  expect(result.current.groups[0].slots).toEqual([slot]);
});

it('skips an empty day and still shows the other group when one read fails', async () => {
  mockSlots.mockImplementation(({ date, deliveryType }) => date === day1 ? Promise.resolve([])
    : deliveryType === 'online' ? Promise.resolve([slot]) : Promise.reject(new Error('offline')));
  const { result } = renderHook(() => useAppointmentTimes({ ...request, branchId: 'specific' }), { wrapper });
  await waitFor(() => expect(result.current.groups[1]?.slots).toEqual([slot]));
  expect(result.current.date).toBe(day2);
  expect(result.current.groups[0].failed).toBe(true);
  expect(mockBranches).not.toHaveBeenCalled();
  mockSlots.mockResolvedValue([slot]);
  act(() => result.current.groups[0].retry());
  await waitFor(() => expect(result.current.groups[0].slots).toEqual([slot]));
});

it('never offers stale times when the price request fails or the practitioner changes', async () => {
  const { result, rerender } = renderHook(({ employeeId }: { employeeId: string }) => useAppointmentTimes({ ...request, employeeId }),
    { wrapper, initialProps: { employeeId: 'A' } });
  await waitFor(() => expect(result.current.groups[0]?.slots).toHaveLength(1));
  mockPrices.mockRejectedValue(new Error('changed'));
  await act(async () => { await client.invalidateQueries({ queryKey: ['booking-options'] }); });
  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(result.current.groups).toEqual([]);
  rerender({ employeeId: 'B' });
  expect(result.current.groups).toEqual([]);
  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(mockDays).toHaveBeenCalledTimes(2);
});

it('advances past a full day on a healthy calendar while another calendar needs a retry', async () => {
  mockDays.mockImplementation(({ deliveryType }) => deliveryType === 'online'
    ? Promise.reject(new Error('no connection'))
    : Promise.resolve([{ date: day1, hasSlots: true }, { date: day2, hasSlots: true }]));
  mockSlots.mockImplementation(({ date }) => Promise.resolve(date === day1 ? [] : [slot]));
  const { result } = renderHook(() => useAppointmentTimes(request), { wrapper });
  await waitFor(() => expect(result.current.date).toBe(day2));
  await waitFor(() => expect(result.current.groups[0].slots).toEqual([slot]));
  expect(result.current.daysFailed).toBe(true);
  expect(result.current.groups[0].option).toEqual(visit);
  mockDays.mockResolvedValue([{ date: day2, hasSlots: true }]);
  act(() => result.current.retry());
  await waitFor(() => expect(result.current.groups[1]?.slots).toEqual([slot]));
  expect(result.current.daysFailed).toBe(false);
});

it('does not request unavailable delivery methods or days with no openings', async () => {
  mockPrices.mockResolvedValue({ data: { options: [visit, video], disabledDeliveryTypes: ['ONLINE'] } });
  mockDays.mockResolvedValue([{ date: day1, hasSlots: false }]);
  const { result } = renderHook(() => useAppointmentTimes(request), { wrapper });
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.dates).toEqual([]);
  expect(mockDays).toHaveBeenCalledTimes(1);
  expect(mockDays).toHaveBeenCalledWith(expect.objectContaining({ deliveryType: 'in_person' }));
  expect(mockSlots).not.toHaveBeenCalled();
});

it('offers no fallback slots without a branch and recovers after retry', async () => {
  mockBranches.mockResolvedValueOnce([]);
  const { result } = renderHook(() => useAppointmentTimes(request), { wrapper });
  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(mockDays).not.toHaveBeenCalled();
  act(() => result.current.retry());
  await waitFor(() => expect(result.current.groups[0]?.slots).toHaveLength(1));
  expect(result.current.branchId).toBe('main');
});

it('filters days and quotes by delivery type, keeping a way back when there are no openings', async () => {
  const { result } = renderHook(() => useAppointmentTimes(request), { wrapper });
  await waitFor(() => expect(result.current.groups[0]?.slots).toHaveLength(1));
  expect(result.current.deliveryFilter).toBe('ALL');
  expect(result.current.canFilterDelivery).toBe(true);
  act(() => result.current.selectDelivery('IN_PERSON'));
  await waitFor(() => expect(result.current.groups[0]?.slots).toHaveLength(1));
  expect(result.current.dates).toEqual([day2]);
  expect(result.current.groups.map(g => g.option)).toEqual([visit]);
  act(() => result.current.selectDelivery('ONLINE'));
  expect(result.current.dates).toEqual([day1, day2]);
  expect(result.current.groups.map(g => g.option)).toEqual([video]);
  mockDays.mockImplementation(({ deliveryType }) => Promise.resolve([{ date: day2, hasSlots: deliveryType === 'in_person' }]));
  await act(async () => { await client.invalidateQueries({ queryKey: ['therapists', 'available-days'] }); });
  await waitFor(() => expect(result.current.dates).toEqual([]));
  expect(result.current.canFilterDelivery).toBe(true);
  act(() => result.current.selectDelivery('ALL'));
  await waitFor(() => expect(result.current.date).toBe(day2));
});

it('resets a disabled delivery selection after the administrator changes available options', async () => {
  const { result } = renderHook(() => useAppointmentTimes(request), { wrapper });
  await waitFor(() => expect(result.current.groups[0]?.slots).toHaveLength(1));
  act(() => result.current.selectDelivery('ONLINE'));
  mockPrices.mockResolvedValue({ data: { options: [visit, video], disabledDeliveryTypes: ['ONLINE'] } });
  await act(async () => { await client.invalidateQueries({ queryKey: ['booking-options'] }); });
  await waitFor(() => expect(result.current.date).toBe(day2));
  expect(result.current.canFilterDelivery).toBe(false);
  expect(result.current.deliveryFilter).toBe('ALL');
  expect(result.current.groups.map(g => g.option)).toEqual([visit]);
});

it.each([true, false])('drops stale choices and reviews only the filtered quote (client %s)', async signedIn => {
  mockDays.mockResolvedValue([{ date: day2, hasSlots: true }]);
  const screen = render(<AppointmentTimes {...request} signedIn={signedIn} clinicId="c1" />, { wrapper });
  fireEvent.press(await screen.findByText('10:00 AM'));
  expect(screen.getByText('booking.chooseMode')).toBeTruthy();
  fireEvent.press(screen.getByText('booking.deliveryFilter.ONLINE'));
  expect(screen.queryByText('booking.chooseMode')).toBeNull();
  expect(screen.queryByText('booking.inPerson')).toBeNull();
  fireEvent.press(await screen.findByText('10:00 AM'));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: signedIn ? '/(client)/booking/confirm' : '/public-booking/confirm',
    params: expect.objectContaining({ ...request, clinicId: 'c1', branchId: 'main', deliveryType: 'online',
      durationOptionId: 'long', chargedPrice: '23000', scheduledAt: slot.startTime }),
  });
});

it('respects admin price and duration visibility without losing the quoted option at review', async () => {
  mockPrices.mockResolvedValue({ data: { options: [video], showPrice: false, showDuration: false } });
  const view = render(<AppointmentTimes {...request} signedIn />, { wrapper });
  const time = await view.findByText('10:00 AM');
  expect(view.queryByText('booking.deliveryFilter.ONLINE')).toBeNull();
  expect(view.queryByText('booking.minutes')).toBeNull();
  expect(view.queryByText(/230/)).toBeNull();
  expect(view.queryByLabelText(/230|booking.minutes/)).toBeNull();
  fireEvent.press(time);
  expect(mockPush).toHaveBeenCalledWith(expect.objectContaining({
    params: expect.objectContaining({ chargedPrice: '23000', durationOptionId: 'long', deliveryType: 'online' }),
  }));
});
