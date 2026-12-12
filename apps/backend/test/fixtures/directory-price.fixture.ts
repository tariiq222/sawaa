/** Test fixture for an active channel which inherits its configured price. */
export const quotedService = (id: string, price: number | null) => ({
  id, currency: 'SAR', durationOptions: [],
  bookingConfigs: price === null ? [] : [{ deliveryType: 'IN_PERSON', price }],
});
