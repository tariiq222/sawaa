import React from 'react';
import { Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Building2, Mail, MapPin, Phone } from 'lucide-react-native';

import { useRouter } from 'expo-router';
import { useDir } from '@/hooks/useDir';
import { MenuGroup, type MenuEntry } from '@/components/ui/MenuGroup';
import { resolveDefaultBranch } from '@/features/packages/package-flow';
import { useBranding, usePublicBranch, usePublicBranches } from '@/hooks/queries';
import { openInMaps } from '@/lib/maps-link';

/**
 * Shared account support for guests and clients. Omit missing contact channels and unnamed branches.
 */
export function CenterSupportSection() {
  const { t } = useTranslation();
  const router = useRouter();
  const dir = useDir();
  const { contactPhone, contactEmail } = useBranding().data ?? {};
  const branches = usePublicBranches().data ?? [];
  const mainBranchId = resolveDefaultBranch(branches)?.id;
  const branch = usePublicBranch(mainBranchId).data;
  const location = branch && branch.latitude != null && branch.longitude != null
    ? { latitude: branch.latitude, longitude: branch.longitude }
    : null;

  const entries: MenuEntry[] = [];
  if (contactPhone) {
    entries.push({
      key: 'crisis',
      icon: Phone,
      label: t('profile.crisisSupport.title'),
      description: t('profile.crisisSupport.subtitle'),
      value: contactPhone,
      valueDirection: 'ltr',
      onPress: () => { void Linking.openURL(`tel:${contactPhone}`); },
    });
  }
  if (contactEmail?.trim()) {
    entries.push({
      key: 'email', icon: Mail, label: t('home.centerEmail'), value: contactEmail, valueDirection: 'ltr',
      onPress: () => { void Linking.openURL(`mailto:${contactEmail.trim()}`); },
    });
  }
  if (location) {
    entries.push({
      key: 'directions',
      icon: MapPin,
      label: t('profile.directions.title'),
      description: t('profile.directions.subtitle'),
      onPress: () => { void openInMaps(location.latitude, location.longitude); },
    });
  }
  for (const item of branches) {
    const name = dir.isRTL ? item.nameAr : item.nameEn || item.nameAr;
    if (!name?.trim()) continue;
    entries.push({
      key: `branch-${item.id}`, icon: Building2, label: name, description: item.city ?? undefined,
      onPress: () => router.push({ pathname: '/branch/[id]', params: { id: item.id } }),
    });
  }
  if (entries.length === 0) return null;
  return <MenuGroup title={t('profile.support')} entries={entries} />;
}
