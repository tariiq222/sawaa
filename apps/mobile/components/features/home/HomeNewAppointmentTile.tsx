import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import { getGlassRecipe, getSawaaRoles, sawaaRadius, sawaaSpacing } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { useTheme } from '@/theme/useTheme';

const TILE_HEIGHT = 64;
const PLUS = 40;

/** Full-width mint tile: the single entry point to schedule a new appointment. */
export function HomeNewAppointmentTile({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const dir = useDir();
  const colors = useSawaaColors();
  const { scheme } = useTheme();
  const foreground = getGlassRecipe('tinted', scheme).foreground;
  return (
    <GlassSurface
      recipe="tinted"
      radius={sawaaRadius.tile}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('home.newAppointment')}
      testID="home-new-appointment"
      style={styles.tile}
    >
      <View style={[styles.body, { flexDirection: dir.row }]}>
        <Text style={[styles.label, { color: foreground, fontFamily: getFontName(dir.locale, '700'), textAlign: dir.textAlign, writingDirection: dir.writingDirection }]}>
          {t('home.newAppointment')}
        </Text>
        <View style={[styles.plus, { backgroundColor: colors.ink[900] }]}>
          <Plus size={22} color={getSawaaRoles(scheme).background} strokeWidth={1.75} />
        </View>
      </View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  tile: { minHeight: TILE_HEIGHT },
  body: { flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: sawaaSpacing.xl, gap: sawaaSpacing.md },
  label: { flex: 1, fontSize: 18, lineHeight: 24 },
  plus: { width: PLUS, height: PLUS, borderRadius: PLUS / 2, alignItems: 'center', justifyContent: 'center' },
});
