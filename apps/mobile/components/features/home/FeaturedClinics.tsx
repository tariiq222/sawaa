import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Building2 } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Thumb } from '@/components/ui/Thumb';
import { Tile } from '@/components/ui/Tile';
import { useDir } from '@/hooks/useDir';
import type { ClinicEntry } from '@/lib/clinics';
import { getFontName } from '@/theme/fonts';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

interface FeaturedClinicsProps {
  clinics: ClinicEntry[];
  signedIn: boolean;
  width: number;
}

export function FeaturedClinics({ clinics, signedIn, width }: FeaturedClinicsProps) {
  const colors = useSawaaColors();
  const dir = useDir();
  const router = useRouter();
  const { t } = useTranslation();
  const text = { textAlign: dir.textAlign, writingDirection: dir.writingDirection };
  return clinics.map(clinic => {
    const name = dir.isRTL ? clinic.nameAr : clinic.nameEn || clinic.nameAr;
    const count = t('clinics.therapistsCount', { count: clinic.therapistCount });
    return (
      <Tile key={clinic.id} padding={0} style={{ width }} testID={'home-clinic-' + clinic.id}
        onPress={() => router.push({ pathname: signedIn ? '/(client)/clinic/[id]' : '/public-clinic/[id]', params: { id: clinic.id } })}
        accessibilityLabel={name + (dir.isRTL ? '، ' : ', ') + count}>
        <Thumb uri={clinic.imageUrl} width="100%" height={Math.round(width / 2)} radius={0} icon={Building2} />
        <View style={styles.body}>
          <Text style={[styles.name, text, { fontFamily: getFontName(dir.locale, '700'), color: colors.ink[900] }]}>{name}</Text>
          <Text style={[styles.meta, text, { fontFamily: getFontName(dir.locale, '400'), color: colors.ink[700] }]}>{count}</Text>
        </View>
      </Tile>
    );
  });
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: sawaaSpacing.md, paddingVertical: sawaaSpacing.sm, gap: 2 },
  name: { fontSize: 15, lineHeight: 22 },
  meta: { fontSize: sawaaType.bodySm.fontSize, lineHeight: sawaaType.bodySm.lineHeight },
});
