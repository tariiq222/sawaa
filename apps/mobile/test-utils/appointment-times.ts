/** One deterministic quote and slot. Routing and selection remain real in screen tests. */
export const useAppointmentTimes = () => ({
  dates: ['2026-12-13'], date: '2026-12-13', chooseDay: jest.fn(), branchId: 'branch-1',
  groups: [{
    option: { deliveryType: 'ONLINE', durationOptionId: 'online-45', durationMins: 45,
      price: 31000, currency: 'SAR', label: null },
    slots: [{ startTime: '2026-12-13T10:00:00Z', endTime: '2026-12-13T10:45:00Z' }],
    loading: false, failed: false, retry: jest.fn(),
  }],
});
