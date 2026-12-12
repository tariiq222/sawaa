import { appointmentStarts } from '../appointment-starts';
import type { PractitionerBookingOption } from '../booking-options';

const option: PractitionerBookingOption = {
  durationOptionId: 'hour', durationMins: 60, deliveryType: 'IN_PERSON', price: 40000, currency: 'SAR', label: null,
};
const early = { startTime: '2026-12-12T17:00:00Z', endTime: '2026-12-12T18:00:00Z' };
const late = { startTime: '2026-12-12T18:00:00Z', endTime: '2026-12-12T19:00:00Z' };

it('sorts starts, ignores invalid dates and collapses duplicate wire rows for the same quote', () => {
  const starts = appointmentStarts([{ option, slots: [late, early, early, { ...early, startTime: '' }] }]);
  expect(starts.map(start => start.offers.map(offer => offer.slot))).toEqual([[early], [late]]);
});

it('unifies equivalent clock instants but retains exact IDs, wire times, duration, price and delivery', () => {
  const local = { startTime: '2026-12-12T20:00:00+03:00', endTime: '2026-12-12T21:30:00+03:00' };
  const long = { ...option, durationOptionId: 'long', durationMins: 90, price: 80000 };
  const alt = { ...option, durationOptionId: 'alt' };
  const online = { ...option, deliveryType: 'ONLINE' as const };
  const starts = appointmentStarts([
    { option, slots: [early] }, { option: long, slots: [local] },
    { option: online, slots: [early] }, { option: alt, slots: [early] },
  ]);
  expect(starts).toHaveLength(1);
  expect(starts[0].offers).toEqual([
    { option, slot: early }, { option: long, slot: local },
    { option: online, slot: early }, { option: alt, slot: early },
  ]);
});
