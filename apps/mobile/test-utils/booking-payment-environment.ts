// Capability and session changes are driven explicitly by each checkout test.
export const mockCheckout = {
  locale: 'en' as 'ar' | 'en', userId: 'user-1' as string | null,
  nativeEnabled: true, nativeError: false, nativeLoading: false, appleAvailable: false, bankEnabled: false,
};

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => require('@/test-utils/translation').translatedTestMessage(key, mockCheckout.locale) }) }));

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockCreate = jest.fn();
const mockInit = jest.fn();
const mockBrowser = jest.fn();
const mockGetBooking = jest.fn();
const mockNativeRefetch = jest.fn();
jest.mock('@/features/payments/native-payment-capabilities', () => ({ useNativePaymentCapabilities: () => ({ enabled: mockCheckout.nativeEnabled, applePayAvailable: mockCheckout.appleAvailable, isLoading: mockCheckout.nativeLoading, isError: mockCheckout.nativeError, refetch: mockNativeRefetch }) }), { virtual: true });
const mockBankQuery = jest.fn((..._args: unknown[]) => ({ data: { enabled: mockCheckout.bankEnabled, accounts: mockCheckout.bankEnabled ? [{ id: 'bank-1' }] : [] }, isLoading: false, isError: false, refetch: jest.fn() }));
const mockStorage = new Map<string, string>();
jest.mock('expo-router', () => ({ useFocusEffect: () => {}, useRouter: () => ({ replace: mockReplace, push: mockPush }) }));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ isRTL: false }) }));
jest.mock('@/hooks/use-redux', () => ({ useAppSelector: () => mockCheckout.userId }));
jest.mock('@/services/native-session-state', () => ({ getSessionEpoch: () => 1, isSessionCurrent: () => true }));
jest.mock('@/hooks/queries', () => ({
  useBookPackageCredit: () => ({ mutateAsync: jest.fn() }),
  useBankTransferSettings: (...args: unknown[]) => mockBankQuery(...args),
  usePublicPaymentMethods: () => ({ data: { moyasarEnabled: true, atClinicEnabled: true }, isLoading: false, isError: false, refetch: jest.fn() }),
}));
jest.mock('@/constants/config', () => ({ APP_SCHEME: 'sawa' }));
jest.mock('@/services/client/bookings', () => ({ clientBookingsService: {
  create: (...args: unknown[]) => mockCreate(...args), getById: (...args: unknown[]) => mockGetBooking(...args),
} }));
const mockGetInvoice = jest.fn();
jest.mock('@/services/client/payments', () => ({ clientPaymentsService: { initPayment: (...args: unknown[]) => mockInit(...args), getInvoice: (...args: unknown[]) => mockGetInvoice(...args) } }));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: (...args: unknown[]) => mockBrowser(...args) }));
jest.mock('expo-haptics', () => ({ notificationAsync: jest.fn(), NotificationFeedbackType: { Success: 'success' } }));
jest.mock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: {
  getItem: async (key: string) => mockStorage.get(key) ?? null,
  setItem: async (key: string, value: string) => { mockStorage.set(key, value); },
  removeItem: async (key: string) => { mockStorage.delete(key); },
} }));

export { mockReplace, mockPush, mockCreate, mockInit, mockBrowser, mockGetBooking, mockNativeRefetch, mockBankQuery, mockStorage, mockGetInvoice };
