import { visibleFamilies } from '../public-packages';
import type { PackageFamily } from '@sawaa/shared/types';

it('keeps only published offers, without modifying the cached catalog', () => {
  const families = [
    { id: 'active', options: [{ id: 'available' }, { id: 'draft', isPublic: false }, { id: 'paused', isActive: false }] },
    { id: 'empty', options: [] },
    { id: 'archived', archivedAt: '2026-12-01', options: [{}] },
    { id: 'hidden', isPublic: false, options: [{}] },
    { id: 'no-live-offers', options: [{ archivedAt: '2026-12-01' }] },
  ] as unknown as PackageFamily[];
  expect(visibleFamilies(families)).toEqual([{ id: 'active', options: [{ id: 'available' }] }]);
  expect(families[0].options).toHaveLength(3);
});
