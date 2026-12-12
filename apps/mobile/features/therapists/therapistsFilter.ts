import type { PublicEmployeeItem } from '@/services/client/employees';
import { HALALAS_PER_SAR } from '@/lib/money';

export const therapistFilters = ['women', 'under300'] as const;
export type TherapistChip = typeof therapistFilters[number] | null;

/** Ceiling for the «< 300 ﷼» chip, in halalas. The API reports
 *  `minServicePrice` in integer halalas, so the comparison must be in halalas
 *  too — comparing halalas against a SAR figure matched nearly everyone. */
const UNDER_300_SAR_IN_HALALAS = 300 * HALALAS_PER_SAR;

export function applyTherapistFilters(
  list: PublicEmployeeItem[],
  query: string,
  chip: TherapistChip,
  servicePrices?: Readonly<Record<string, { price: number; currency: string }>>,
): PublicEmployeeItem[] {
  let result = list;

  const q = query.trim().toLowerCase();
  if (q) {
    result = result.filter(
      (e) =>
        e.nameAr?.toLowerCase().includes(q) ||
        e.nameEn?.toLowerCase().includes(q) ||
        e.specialty?.toLowerCase().includes(q) ||
        e.specialtyAr?.toLowerCase().includes(q),
    );
  }

  if (chip === 'women') return result.filter(person => person.gender === 'FEMALE');
  if (chip === 'under300') {
    return result.filter(person => {
      const quote = servicePrices?.[person.id];
      const price = servicePrices ? quote?.price : person.minServicePrice;
      return (!servicePrices || quote?.currency === 'SAR') && price != null && price >= 0 && price < UNDER_300_SAR_IN_HALALAS;
    });
  }
  return result;
}
