import type { Slot } from '@/components/features/booking/TimeSlotsGrid';
import type { PractitionerBookingOption } from './booking-options';

export interface QuotedSlot {
  option: PractitionerBookingOption;
  slot: Slot;
}

export function quoteKey(option: PractitionerBookingOption) {
  return JSON.stringify([option.deliveryType, option.durationOptionId, option.durationMins, option.price, option.currency]);
}

/** Group only the displayed clock start. Every quote keeps its own wire time, price and duration ID. */
export function appointmentStarts(groups: readonly { option: PractitionerBookingOption; slots: Slot[] }[]) {
  const starts = new Map<number, Map<string, QuotedSlot>>();
  for (const { option, slots } of groups) {
    for (const slot of slots) {
      const instant = Date.parse(slot.startTime);
      if (!Number.isFinite(instant)) continue;
      const offers = starts.get(instant) ?? new Map<string, QuotedSlot>();
      offers.set(quoteKey(option), { option, slot });
      starts.set(instant, offers);
    }
  }
  return Array.from(starts, ([instant, offers]) => ({ instant, offers: [...offers.values()] }))
    .sort((a, b) => a.instant - b.instant);
}
