import React from 'react';
import { Banknote } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { useDir } from '@/hooks/useDir';
import { formatCurrencyAmount } from '@/lib/currency-display';
import type { PublicEmployeeItem } from '@/services/client/employees';

import { DirectoryCard } from './DirectoryCard';

/** Localised display fields of a practitioner, shared by list, clinic and search surfaces. */
export function therapistDisplay(item: PublicEmployeeItem, isRTL: boolean, unknownName: string) {
  const clean = (value: string | null | undefined) => value?.trim().replace(/\s+/g, ' ') || null;
  const name = clean(isRTL ? item.nameAr : item.nameEn) ?? clean(item.nameAr) ?? clean(item.nameEn) ?? unknownName;
  const key = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[\s.،,\u0640]|[\u064B-\u065F]/g, '');
  const names = [name, item.nameAr, item.nameEn].filter((n): n is string => Boolean(n)).map(key);
  const distinct = (value: string | null) => value && !names.includes(key(value)) ? value : null;
  const specialty = distinct(clean(isRTL ? item.specialtyAr : item.specialty))
    ?? distinct(clean(isRTL ? item.specialty : item.specialtyAr));
  const subtitle = distinct(clean(item.title)) ?? specialty;
  return { name, specialty, subtitle };
}

interface TherapistCardProps {
  item: PublicEmployeeItem;
  onPress: () => void;
  /** Overrides `minServicePrice`: the price for the selected service; `null` hides the price. */
  servicePrice?: { price: number; currency: string } | null;
  /** Adds a separate «View profile» link (booking therapist step). */
  onViewProfile?: () => void;
  /** Hide price and availability (used where only identity matters, e.g. clinic practitioners). */
  compact?: boolean;
}

/**
 * Practitioner list card. Only real fields are shown: availability today and
 * the lowest service price. Delivery types and next-appointment times are not
 * part of the public directory payload, so they are not rendered.
 */
export function TherapistCard({ item, onPress, servicePrice, onViewProfile, compact = false }: TherapistCardProps) {
  const { t } = useTranslation();
  const dir = useDir();
  const { name, subtitle } = therapistDisplay(item, dir.isRTL, t('therapists.unknownName'));
  const price = servicePrice !== undefined
    ? servicePrice?.price
    : item.minServicePrice;
  const currency = servicePrice?.currency ?? 'SAR';
  const hasPrice = !compact && typeof price === 'number' && price > 0;
  return (
    <DirectoryCard
      title={name}
      subtitle={subtitle}
      imageUri={item.publicImageUrl}
      pills={[]}
      meta={hasPrice
        ? { icon: Banknote, text: t('therapists.fromPrice', { price: formatCurrencyAmount(price as number, currency, dir.isRTL) }) }
        : null}
      onPress={onPress}
      secondaryAction={onViewProfile ? { primaryLabel: t('home.bookNow'), label: t('therapists.viewProfile'), onPress: onViewProfile } : null}
      testID={`therapist-${item.id}`}
    />
  );
}
