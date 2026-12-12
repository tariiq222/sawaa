import { selectBookableClinicEntries } from '@sawaa/shared/catalog';
import type { PublicCatalogRaw } from '@/services/client/catalog';
import type { PublicEmployeeItem } from '@/services/client/employees';

export interface ClinicEntry {
  id: string;
  nameAr: string;
  nameEn: string | null;
  imageUrl?: string | null;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  therapistCount: number;
  serviceCount: number;
  serviceIds: string[];
  bookingMode: 'DIRECT' | 'SERVICES';
  directServiceId: string | null;
}

/** See docs/architecture/clinic-service-booking-contract.md. */
export function deriveClinics(
  catalog: PublicCatalogRaw,
  therapists: Pick<PublicEmployeeItem, 'serviceIds' | 'isBookable'>[],
): ClinicEntry[] {
  return selectBookableClinicEntries(catalog, therapists).map(({ category, ...entry }) => ({
    id: category.id,
    nameAr: category.nameAr,
    nameEn: category.nameEn,
    imageUrl: category.imageUrl ?? null,
    // A service description belongs to that service, not its parent clinic.
    descriptionAr: null,
    descriptionEn: null,
    ...entry,
  }));
}
