/** Home screen query fixtures shared by directory, clock and focus cases. */
const mockHistory = jest.fn();
const mockCards = { data: [{ id: 'a', titleAr: 'بطاقة', titleEn: 'Admin card', destination: 'CLINICS' }], refetch: jest.fn() };
const mockHome = jest.fn();
const mockRefresh = jest.fn();
const mockGroups = { data: [] as { isPublic: boolean; id?: string; nameEn?: string }[], isError: false, isStale: false, isFetching: false, refetch: mockRefresh };
const mockPackages = { data: [] as { isPublic: boolean; isActive?: boolean; id?: string; nameEn?: string; imageUrl?: string }[], isError: false, refetch: jest.fn() };
const mockCredits = { data: [{ status: 'ACTIVE', credits: [{ totalQuantity: 4, remaining: 2, serviceIsBookable: true, serviceId: 'scale', employeeId: 'p', durationOptionId: 'd' }] }], refetch: jest.fn() };
const mockTherapists = { data: [{ id: 'p', nameEn: 'Sara', specialty: 'Family', slug: 'sara', serviceIds: ['scale'], isBookable: true }], refetch: jest.fn() };
const mockCatalog = { data: { departments: [], categories: [{ id: 'tests', kind: 'SERVICE_GROUP', nameAr: 'القياس والتقويم', nameEn: null }],
  services: [{ id: 'scale', nameEn: 'Assessment', categoryId: 'tests' }] }, refetch: jest.fn() };

jest.mock('@/hooks/queries', () => ({
  useMobileHomeCards: () => mockCards,
  useClientBookings: () => mockHistory(),
  useHome: (enabled: boolean) => mockHome(enabled),
  useTherapists: () => mockTherapists,
  usePublicCatalog: () => mockCatalog,
  usePackagePurchases: () => mockCredits,
  useGroupSessions: () => mockGroups,
  usePackageFamilies: () => mockPackages,
  useClientEmailStatus: () => ({ data: undefined }),
}));

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: { View }, Easing: { out: () => null, cubic: () => null }, FadeInDown: { duration: () => ({ easing: () => null, delay: () => ({ duration: () => ({ easing: () => null }) }) }), delay: () => ({ duration: () => ({ easing: () => null }) }) } };
});

export { mockHistory, mockCards, mockHome, mockRefresh, mockGroups, mockPackages, mockCredits, mockTherapists, mockCatalog };
