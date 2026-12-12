import type { ImageSourcePropType } from 'react-native';
import type { DirectoryResult } from '@/lib/home-directory';
import { clinicPhoto } from './clinicPhoto';
import { sawaaPhotos } from './index';

// Match the center's existing illustrations for display only. Eligibility comes from the catalog.
const assessments = new Map([
  ['فحص الحالة العقلية', require('./mental-status.webp')],
  ['قياس الذكاء بينيه', require('./binet.webp')],
  ['قياس الذكاء ويكسلر', require('./wechsler.webp')],
  ['مقاييس نفسية', require('./psychological-scales.webp')],
  ['مقياس الشخصية MMPI', require('./mmpi.webp')],
]);

export function directoryPhoto(item: DirectoryResult): ImageSourcePropType | null {
  if (item.kind === 'therapist') return null;
  if (item.kind === 'clinic') return clinicPhoto(item) ?? sawaaPhotos.hero;
  if (item.imageUrl?.trim()) return { uri: item.imageUrl.trim() };
  if (item.kind === 'program') return sawaaPhotos.support;
  if (item.kind === 'package') return sawaaPhotos.hero;
  const key = item.nameAr.replace(/["“”«»]/g, '').trim();
  return assessments.get(key) ?? sawaaPhotos.measurement;
}
