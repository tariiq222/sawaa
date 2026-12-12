import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Tile } from '@/components/ui/Tile';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import type { DirState } from '@/hooks/useDir';
import type { PublicEmployeeItem } from '@/services/client/employees';

interface TherapistsRowProps {
  therapists: PublicEmployeeItem[];
  dir: DirState;
  f400: string;
  f600: string;
  f700: string;
}

const AVATAR = 40;
const ROW_HEIGHT = 52;

const HONORIFIC = /^(?:الدكتور|الدكتورة|الأستاذ|الأستاذة|الاستاذ|الاستاذة|المهندس|المهندسة|[دأام]|dr|mr|mrs|ms|prof)\.?$/i;
const GLUED_HONORIFIC = /^(?:[دأام]|dr|mr|mrs|ms|prof)\.(.+)$/i;

function firstLetter(word: string): string {
  const bare = word.startsWith('ال') && word.length > 2 ? word.slice(2) : word;
  return Array.from(bare)[0] ?? '';
}

/** First letters of the first and last name words, skipping a leading honorific and the article "ال". */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length > 0) {
    if (HONORIFIC.test(words[0])) words.shift();
    else {
      const glued = GLUED_HONORIFIC.exec(words[0]);
      if (glued) words[0] = glued[1];
    }
  }
  if (words.length === 0) return '';
  const picked = words.length === 1 ? [words[0]] : [words[0], words[words.length - 1]];
  return picked.map(firstLetter).filter(Boolean).join(' ');
}

/** Practitioner rows in one glass tile: own photo when there is one, otherwise a plain initials disc. */
export function TherapistsRow({ therapists, dir, f400, f600, f700 }: TherapistsRowProps) {
  const colors = useSawaaColors();
  const { t } = useTranslation();
  const router = useRouter();
  const [failedImages, setFailedImages] = React.useState<Record<string, string>>({});
  const Chevron = dir.isRTL ? ChevronLeft : ChevronRight;
  const text = { writingDirection: dir.writingDirection, textAlign: dir.textAlign } as const;

  if (therapists.length === 0) {
    return (
      <Tile variant="glass" padding={sawaaSpacing.lg}>
        <Text style={[styles.empty, text, { fontFamily: f600, color: colors.ink[700] }]}>{t('therapists.empty')}</Text>
      </Tile>
    );
  }

  return (
    <Tile variant="glass" padding={0}>
      <View style={styles.inner}>
        {therapists.map((therapist) => {
          const name = (dir.isRTL ? therapist.nameAr : therapist.nameEn) ?? therapist.nameAr ?? therapist.nameEn ?? '';
          const specialty = (dir.isRTL ? therapist.specialtyAr : therapist.specialty) ?? therapist.specialty ?? therapist.specialtyAr ?? '';
          const subtitle = therapist.title || specialty;
          const photo = therapist.publicImageUrl && failedImages[therapist.id] !== therapist.publicImageUrl ? therapist.publicImageUrl : null;
          return (
            <Pressable
              key={therapist.id}
              onPress={() => router.push({ pathname: '/public-detail/[kind]/[id]', params: { kind: 'therapist', id: therapist.slug ?? therapist.id } })}
              accessibilityRole="button"
              accessibilityLabel={name}
              style={[styles.row, { flexDirection: dir.row }]}
            >
              {photo ? (
                <Image
                  source={{ uri: photo }}
                  resizeMode="cover"
                  accessibilityLabel={name}
                  onError={() => setFailedImages((previous) => ({ ...previous, [therapist.id]: therapist.publicImageUrl! }))}
                  style={[styles.avatar, { backgroundColor: colors.teal[100] }]}
                />
              ) : (
                <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.avatar, styles.initialsDisc, { backgroundColor: colors.teal[100] }]}>
                  <Text style={[styles.initials, { fontFamily: f700, color: colors.teal[700] }]}>{initialsOf(name)}</Text>
                </View>
              )}
              <View style={styles.body}>
                <Text numberOfLines={1} style={[styles.name, text, { fontFamily: f700, color: colors.ink[900] }]}>{name}</Text>
                {subtitle ? <Text numberOfLines={1} style={[styles.specialty, text, { fontFamily: f400, color: colors.ink[500] }]}>{subtitle}</Text> : null}
              </View>
              <Chevron size={20} color={colors.ink[500]} strokeWidth={1.75} />
            </Pressable>
          );
        })}
      </View>
    </Tile>
  );
}

const styles = StyleSheet.create({
  inner: { paddingHorizontal: 13, paddingVertical: 3 },
  row: { minHeight: ROW_HEIGHT, alignItems: 'center', gap: sawaaSpacing.md },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2 },
  initialsDisc: { alignItems: 'center', justifyContent: 'center' },
  initials: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight },
  body: { flex: 1, minWidth: 0 },
  name: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight },
  specialty: { fontSize: sawaaType.caption.fontSize, lineHeight: sawaaType.caption.lineHeight },
  empty: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight },
});
