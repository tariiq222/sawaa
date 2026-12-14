import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRightLeft, ChevronDown, Star } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { IconButton } from '@/components/ui/IconButton';
import { Tile } from '@/components/ui/Tile';
import { useDir } from '@/hooks/useDir';
import type { PublicEmployeeItem } from '@/services/client/employees';
import { getFontName } from '@/theme/fonts';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { InitialsDisc } from './InitialsDisc';
import { therapistDisplay } from './TherapistCard';

/** Only used beside the visible name of the choice it replaces. */
export function ChangeSelectionButton({ label, onPress }: { label: string; onPress: () => void }) {
  const colors = useSawaaColors();
  return (
    <IconButton
      icon={<ArrowRightLeft size={20} strokeWidth={1.8} color={colors.teal[700]} />}
      accessibilityLabel={label}
      onPress={onPress}
      style={{ backgroundColor: colors.teal[100] }}
    />
  );
}

export function InlineAction({ label, onPress, expanded }: {
  label: string;
  onPress: () => void;
  expanded?: boolean;
}) {
  const dir = useDir();
  const colors = useSawaaColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      style={({ pressed }) => [styles.action, { flexDirection: dir.row, opacity: pressed ? 0.65 : 1 }]}
      onPress={onPress}>
      <Text style={[styles.link, { color: colors.teal[700], fontFamily: getFontName(dir.locale, '600') }]}>{label}</Text>
      {expanded !== undefined ? <ChevronDown size={16} color={colors.teal[700]}
        style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }} /> : null}
    </Pressable>
  );
}

export function BookingProfile({ person, onChange }: { person: PublicEmployeeItem; onChange?: () => void }) {
  const { t } = useTranslation();
  const dir = useDir();
  const colors = useSawaaColors();
  const [expanded, setExpanded] = useState(false);
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const photo = person.publicImageUrl?.trim();
  const showPortrait = expanded && photo && photo !== failedPhoto;
  const { name, specialty, subtitle } = therapistDisplay(person, dir.isRTL, t('therapists.unknownName'));
  const bio = ((dir.isRTL ? person.publicBioAr : person.publicBioEn) ?? person.publicBioEn ?? person.publicBioAr)?.trim();
  const row = { flexDirection: dir.row } as const;
  const normal = { textAlign: dir.textAlign, writingDirection: dir.writingDirection,
    fontFamily: getFontName(dir.locale, '400'), color: colors.ink[700] } as const;
  const strong = { ...normal, fontFamily: getFontName(dir.locale, '700'), color: colors.ink[900] };
  const extra = [
    specialty && specialty !== subtitle ? [t('employeeProfile.specialtyLabel'), specialty] : null,
    person.experience && person.experience > 0
      ? [t('employeeProfile.experienceLabel'), t('employeeProfile.experienceYears', { count: person.experience })] : null,
    person.languages?.length ? [t('employeeProfile.languagesLabel'), person.languages.join(dir.isRTL ? '، ' : ', ')] : null,
  ].filter((item): item is string[] => Boolean(item));
  const hasDetails = Boolean((bio && bio !== subtitle) || extra.length);
  return (
    <Tile testID="appointment-practitioner" padding={sawaaSpacing.md}>
      {showPortrait ? <Image testID="profile-full-photo" accessible={false} source={{ uri: photo }} resizeMode="contain"
        style={styles.portrait} onError={() => setFailedPhoto(photo)} /> : null}
      <View style={[styles.identity, row]}>
        {!showPortrait ? <InitialsDisc name={name} uri={photo === failedPhoto ? null : photo} size={60} /> : null}
        <View style={styles.content}>
          <Text accessibilityRole="header" style={[styles.title, strong]}>{name}</Text>
          {subtitle ? <Text style={[styles.body, normal]}>{subtitle}</Text> : null}
          {person.ratingCount && person.ratingCount > 0 && typeof person.ratingAverage === 'number' ? (
            <View style={[styles.rating, row]}>
              <Star size={15} color={colors.accent.amber} fill={colors.accent.amber} />
              <Text style={strong}>{person.ratingAverage.toLocaleString(dir.isRTL ? 'ar-SA' : 'en-US', { maximumFractionDigits: 1 })}</Text>
              <Text style={normal}>{t('employeeProfile.ratingCount', { count: person.ratingCount })}</Text>
            </View>
          ) : null}
        </View>
        {hasDetails || onChange ? (
          <View style={[styles.links, row]}>
            {hasDetails ? <InlineAction label={t('employeeProfile.about')} expanded={expanded} onPress={() => setExpanded(!expanded)} /> : null}
            {onChange ? <ChangeSelectionButton label={t('booking.changeSpecialist')} onPress={onChange} /> : null}
          </View>
        ) : null}
      </View>
      {expanded && hasDetails ? (
        <View style={styles.details}>
          {bio && bio !== subtitle ? <Text style={[styles.body, normal]}>{bio}</Text> : null}
          {extra.map(([label, value]) => (
            <View key={label} style={[styles.rating, row]}>
              <Text style={strong}>{label}</Text>
              <Text style={normal}>{value}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Tile>
  );
}

const styles = StyleSheet.create({
  portrait: { width: '100%', height: 170, marginBottom: sawaaSpacing.sm },
  identity: { alignItems: 'center', flexWrap: 'wrap', columnGap: sawaaSpacing.md },
  content: { flexBasis: 145, flexGrow: 1, gap: 2 },
  title: { fontSize: sawaaType.subheading.fontSize, lineHeight: sawaaType.subheading.lineHeight },
  body: { fontSize: sawaaType.body.fontSize, lineHeight: 22 },
  links: { alignItems: 'center', flexWrap: 'wrap', gap: sawaaSpacing.lg },
  link: { fontSize: sawaaType.body.fontSize, flexShrink: 1 },
  action: { minHeight: 44, alignItems: 'center', gap: 4, maxWidth: '100%' },
  details: { gap: sawaaSpacing.sm, marginTop: sawaaSpacing.md },
  rating: { alignItems: 'center', flexWrap: 'wrap', gap: 6 },
});
