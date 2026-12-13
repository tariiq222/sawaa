import type { PackageFamily } from '@sawaa/shared/types';

function published(row: { isActive?: boolean; isPublic?: boolean; archivedAt?: string | null }) {
  return row.isActive !== false && row.isPublic !== false && row.archivedAt == null;
}

/** The catalog controls discovery only. Purchased credits have their own query and routes. */
export function hasPublicOffer(family: PackageFamily) {
  return published(family) && Boolean(family.options?.some(published));
}

export function visibleFamilies(families: PackageFamily[]) {
  return families.filter(hasPublicOffer).map(family => ({ ...family, options: family.options.filter(published) }));
}
