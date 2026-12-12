import type { Prisma } from '@prisma/client';

export const publicAssignmentSelect = {
  id: true, employeeId: true, serviceId: true, useCustomPricing: true, disabledDeliveryTypes: true,
} satisfies Prisma.EmployeeServiceSelect;

type Assignment = Prisma.EmployeeServiceGetPayload<{ select: typeof publicAssignmentSelect }>;

/** Fetch the same active options as GetPractitionerBookingOptionsHandler, in batches.
 * Limit custom rows and overrides to the public practitioners in this response. */
export function directoryServiceSelect(links: Assignment[]) {
  const ids = links.map(link => link.id);
  return {
    id: true, currency: true, hidePriceOnBooking: true,
    bookingConfigs: {
      where: { isActive: true },
      select: { deliveryType: true, price: true },
    },
    durationOptions: {
      where: { isActive: true, OR: [{ employeeServiceId: null }, { employeeServiceId: { in: ids } }] },
      select: {
        employeeServiceId: true, deliveryType: true, currency: true, price: true,
        employeeOptions: {
          where: { isActive: true, employeeServiceId: { in: ids } },
          select: { employeeServiceId: true, priceOverride: true },
        },
      },
    },
  } satisfies Prisma.ServiceSelect;
}

type Service = Prisma.ServiceGetPayload<{ select: ReturnType<typeof directoryServiceSelect> }>;

/** The directory has a single SAR field. Never use the service base price,
 * particularly the placeholder on hidden DIRECT clinic services. */
export function directoryPrice(link: Assignment, service: Service): number | null {
  if (service.hidePriceOnBooking) return null;
  let minimum: number | null = null;
  function consider(value: Prisma.Decimal, currency: string) {
    const price = Number(value);
    if (currency !== 'SAR' || !Number.isSafeInteger(price) || price < 0) return;
    if (minimum === null || price < minimum) minimum = price;
  }
  for (const config of service.bookingConfigs) {
    if (link.disabledDeliveryTypes.includes(config.deliveryType)) continue;
    const options = service.durationOptions.filter(row =>
      row.deliveryType === config.deliveryType && row.employeeServiceId === (link.useCustomPricing ? link.id : null));
    if (!options.length && !link.useCustomPricing) consider(config.price, service.currency);
    for (const row of options) {
      const override = link.useCustomPricing ? undefined
        : row.employeeOptions.find(o => o.employeeServiceId === link.id)?.priceOverride;
      consider(override ?? row.price, row.currency);
    }
  }
  return minimum;
}
