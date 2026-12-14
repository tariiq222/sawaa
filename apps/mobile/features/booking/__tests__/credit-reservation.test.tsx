import { act, renderHook } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { createTestQueryEnvironment } from '@/test-utils/query-wrapper';
import { useBookingPayment } from '../use-booking-payment';

const mockBook = jest.fn();
const mockCreate = jest.fn();
const mockResume = jest.fn();
const mockSave = jest.fn();
const mockReplace = jest.fn();
let mockEpoch = 1;
jest.mock('@/services/native-session-state', () => ({
  getSessionEpoch: () => mockEpoch, isSessionCurrent: (epoch: number) => epoch === mockEpoch,
}));
jest.mock('@/hooks/use-redux', () => ({ useAppSelector: () => 'client-1' }));
jest.mock('@/hooks/queries', () => ({
  useBookPackageCredit: () => ({ mutateAsync: mockBook }),
  useBankTransferSettings: () => ({}),
  usePublicPaymentMethods: () => ({ data: { atClinicEnabled: true } }),
}));
jest.mock('@/services/client/bookings', () => ({ clientBookingsService: { create: (...args: unknown[]) => mockCreate(...args) } }));
jest.mock('@/services/client/payments', () => ({ clientPaymentsService: {} }));
jest.mock('@/features/booking/payment-resume-state', () => ({
  bookingPaymentDraft: (draft: unknown) => draft, resolvePendingBookingResume: (...args: unknown[]) => mockResume(...args),
  savePendingBookingCheckout: (...args: unknown[]) => mockSave(...args),
}));
jest.mock('@/features/payments/native-payment-capabilities', () => ({ useNativePaymentCapabilities: () => ({ enabled: false }) }));
jest.mock('expo-router', () => ({ useFocusEffect: () => {}, useRouter: () => ({ replace: mockReplace }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const input = { branchId: 'branch', employeeId: 'person', serviceId: 'service', scheduledAt: '2026-12-20T10:00:00Z',
  durationOptionId: 'duration', deliveryType: 'online' as const, amount: '30000' };
const confirmed = { id: 'booking', status: 'CONFIRMED', packageCreditId: 'credit' };
function setup() {
  const { wrapper } = createTestQueryEnvironment();
  return renderHook((draft: typeof input) => useBookingPayment(draft), { initialProps: input, wrapper });
}
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockResume.mockResolvedValue({ kind: 'missing' });
  mockBook.mockResolvedValue(confirmed);
});
afterEach(() => jest.restoreAllMocks());

it('shares one lock with paid booking and preserves the selected slot without an invoice', async () => {
  const { result } = setup();
  await act(async () => {
    await Promise.all([result.current.bookWithCredit('credit'), result.current.bookWithCredit('other'), result.current.pay('at_center')]);
  });
  expect(mockBook).toHaveBeenCalledTimes(1);
  expect(mockBook).toHaveBeenCalledWith({ creditId: 'credit', serviceId: 'service', employeeId: 'person', branchId: 'branch',
    durationOptionId: 'duration', deliveryType: 'ONLINE', scheduledAt: '2026-12-20T10:00:00Z' });
  expect(mockCreate).not.toHaveBeenCalled();
  expect(mockSave).toHaveBeenCalledWith('client-1', expect.objectContaining({ serviceId: 'service' }), { bookingId: 'booking', invoiceId: null });
  expect(mockReplace).toHaveBeenCalledWith({ pathname: '/(client)/appointment/[id]', params: { id: 'booking' } });
  expect(result.current.canBookWithCredit).toBe(false);
});

it.each(['ready', 'complete', 'invalid'])('does not replace an existing or unverifiable checkout (%s)', async kind => {
  mockResume.mockResolvedValueOnce({ kind });
  const { result } = setup();
  await act(async () => result.current.bookWithCredit('credit'));
  expect(mockBook).not.toHaveBeenCalled();
  expect(mockReplace).not.toHaveBeenCalled();
});

it('does not submit if the session changed while reading the draft', async () => {
  mockResume.mockImplementationOnce(async () => { mockEpoch++; return { kind: 'missing' }; });
  const { result } = setup();
  await act(async () => result.current.bookWithCredit('credit'));
  expect(mockBook).not.toHaveBeenCalled();
});

it('protects against payment or credit resubmission when the booking response is lost', async () => {
  mockBook.mockRejectedValueOnce(new Error('timeout'));
  const { result, rerender } = setup();
  await act(async () => result.current.bookWithCredit('credit'));
  await act(async () => { await result.current.bookWithCredit('credit'); await result.current.pay('at_center'); });
  expect(mockBook).toHaveBeenCalledTimes(1);
  expect(mockCreate).not.toHaveBeenCalled();
  expect(mockReplace).not.toHaveBeenCalled();
  expect(result.current.canStart).toBe(false);
  rerender({ ...input, scheduledAt: '2026-12-21T10:00:00Z' });
  expect(result.current.canBookWithCredit).toBe(true);
});

it('permits a new selection after a definite server rejection and never shows success', async () => {
  mockBook.mockRejectedValueOnce({ response: { status: 409 } });
  const { result } = setup();
  await act(async () => result.current.bookWithCredit('credit'));
  expect(mockReplace).not.toHaveBeenCalled();
  expect(result.current.canBookWithCredit).toBe(true);
});

it('does not accept a booking response for a different credit', async () => {
  mockBook.mockResolvedValueOnce({ ...confirmed, packageCreditId: 'other' });
  const { result } = setup();
  await act(async () => result.current.bookWithCredit('credit'));
  expect(mockReplace).not.toHaveBeenCalled();
  expect(result.current.canStart).toBe(false);
});
