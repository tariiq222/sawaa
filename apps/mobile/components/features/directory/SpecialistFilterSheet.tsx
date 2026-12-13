import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { AppButton } from '@/components/ui/AppButton';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { useReduceMotion } from '@/hooks/useA11y';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { getSawaaRoles, sawaaRadius, sawaaSpacing } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { useTheme } from '@/theme/useTheme';
import type { ClinicEntry } from '@/lib/clinics';
import type { PublicEmployeeItem } from '@/services/client/employees';
import { matchingSpecialists, type SpecialistFilters } from '@/features/therapists/specialist-directory';

interface Props {
  initial: SpecialistFilters;
  people: PublicEmployeeItem[];
  clinics: ClinicEntry[];
  specialties: { value: string; label: string }[];
  term: string;
  onApply: (next: SpecialistFilters) => void;
  onClose: () => void;
}

export function SpecialistFilterSheet({ initial, people, clinics, specialties, term, onApply, onClose }: Props) {
  const { t } = useTranslation();
  const dir = useDir();
  const colors = useSawaaColors();
  const roles = getSawaaRoles(useTheme().scheme);
  const reduced = useReduceMotion();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(initial);
  const count = matchingSpecialists(people, clinics, term, draft).length;
  const row = { flexDirection: dir.row };
  const bold = { textAlign: dir.textAlign, fontFamily: getFontName(dir.locale, '700'), color: colors.ink[900] };
  function group<K extends keyof SpecialistFilters>(
    key: K, title: string, items: { value: NonNullable<SpecialistFilters[K]>; label: string }[],
  ) {
    if (!items.length) return null;
    return (
      <View style={styles.group}>
        <Text accessibilityRole="header" style={[styles.heading, bold]}>{title}</Text>
        <View style={[styles.options, row]}>
          {items.map(({ label, value }) => (
            <Chip key={value} label={label} selected={draft[key] === value}
              onPress={() => setDraft(old => ({ ...old, [key]: old[key] === value ? undefined : value }))} />
          ))}
        </View>
      </View>
    );
  }
  const genders = (['FEMALE', 'MALE'] as const).filter(g => people.some(p => p.gender === g));
  const years = [5, 10, 15].filter(n => people.some(p => (p.experience ?? 0) >= n));
  return (
    <Modal visible transparent animationType={reduced ? 'none' : 'slide'} onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: roles.scrim }]}>
        <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={onClose} />
        <View accessibilityViewIsModal style={[styles.panel, {
          maxHeight: Math.min(height * 0.88, height - insets.top), backgroundColor: roles.surface,
          paddingBottom: insets.bottom + sawaaSpacing.md,
        }]}>
          <View style={[styles.header, row]}>
            <Text style={[styles.title, bold]} accessibilityRole="header">{t('therapists.filters.title')}</Text>
            <IconButton icon={color => <X size={20} color={color} />} onPress={onClose}
              accessibilityLabel={t('common.cancel')} testID="cancel-specialist-filters" />
          </View>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.sections}>
            {group('specialty', t('employeeProfile.specialtyLabel'), specialties)}
            {group('clinicId', t('clinics.title'), clinics.map(clinic => ({
              value: clinic.id, label: dir.isRTL ? clinic.nameAr : clinic.nameEn || clinic.nameAr,
            })))}
            {group('experience', t('employeeProfile.experienceLabel'), years.map(n => ({
              value: n, label: t(n === 15 ? 'therapists.filters.yearsLong' : 'therapists.filters.years', { number: n.toLocaleString(dir.isRTL ? 'ar-SA' : 'en-US') }),
            })))}
            {group('gender', t('therapists.filters.gender'), genders.map(value => ({
              value, label: t(value === 'FEMALE' ? 'therapists.filters.women' : 'therapists.filters.men'),
            })))}
            {people.some(person => person.minServicePrice != null) ? group('price', t('therapists.filters.price'), [
              { value: 'under300', label: t('therapists.filters.under300') },
              { value: 'from300', label: t('therapists.filters.from300') },
            ]) : null}
            {people.some(person => person.gender == null || person.minServicePrice == null) ? (
              <Text style={[styles.note, { color: colors.ink[500], textAlign: dir.textAlign, fontFamily: getFontName(dir.locale, '400') }]}>
                {t('therapists.filters.dataHint')}
              </Text>
            ) : null}
          </ScrollView>
          <View style={[styles.footer, row, { borderColor: colors.glass.borderSoft }]}>
            <AppButton style={styles.apply} testID="apply-specialist-filters"
              label={t('therapists.filters.show', { number: count.toLocaleString(dir.isRTL ? 'ar-SA' : 'en-US') })}
              onPress={() => onApply(draft)} />
            <AppButton variant="ghost" label={t('therapists.filters.reset')} onPress={() => setDraft({})} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  panel: { borderTopLeftRadius: sawaaRadius.bar, borderTopRightRadius: sawaaRadius.bar },
  header: { alignItems: 'center', justifyContent: 'space-between', padding: sawaaSpacing.lg },
  title: { fontSize: 21, lineHeight: 30, flexShrink: 1 },
  scroll: { flexShrink: 1 },
  sections: { gap: sawaaSpacing.xl, paddingHorizontal: sawaaSpacing.lg, paddingBottom: sawaaSpacing.xl },
  group: { gap: sawaaSpacing.sm },
  note: { fontSize: 13, lineHeight: 20 },
  heading: { fontSize: 16, lineHeight: 23 },
  options: { flexWrap: 'wrap', gap: sawaaSpacing.sm },
  footer: { alignItems: 'center', paddingHorizontal: sawaaSpacing.lg, paddingTop: sawaaSpacing.md, borderTopWidth: StyleSheet.hairlineWidth },
  apply: { flex: 1 },
});
