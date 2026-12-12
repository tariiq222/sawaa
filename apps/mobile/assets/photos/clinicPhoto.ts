import type { ImageSourcePropType } from 'react-native';

import { sawaaPhotos, type SawaaPhotoKey } from './index';
import type { ClinicEntry } from '@/lib/clinics';

// Artwork only. These labels mirror the website's clinic illustrations.
// An unrecognised clinic gets a plain name tile, never another clinic's picture.
const illustrations = new Map<string, SawaaPhotoKey>([
  ['العافية', 'wellness'],
  ['الدعم والمواساة', 'support'],
  ['النمو والتطوير', 'growth'],
  ['السعادة', 'happiness'],
  ['التوافق والتكيف', 'adaptation'],
  ['القياس والتقويم', 'measurement'],
  ['التحفيز والتغيير', 'change'],
  ['الاخصائيين', 'specialists'],
  ['الأخصائيين', 'specialists'],
]);

export function clinicPhoto(clinic: Pick<ClinicEntry, 'nameAr' | 'imageUrl'>): ImageSourcePropType | null {
  const uri = clinic.imageUrl?.trim();
  if (uri) return { uri };
  const key = illustrations.get(clinic.nameAr.trim().replace(/^عيادة\s+/, ''));
  return key ? sawaaPhotos[key] : null;
}
