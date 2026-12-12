import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CalendarPlus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { FeatureAction, featureStyles, useFeatureText } from '@/components/features/home/FeatureTileParts';
import { Tile } from '@/components/ui/Tile';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';

export function GuestHomeTile({ onBook }: { onBook: () => void }) {
  const { t } = useTranslation();
  const text = useFeatureText();
  return (
    <Tile variant="feature" padding={sawaaSpacing.lg} style={styles.hero} testID="guest-home-tile">
      <Text accessibilityRole="header" style={[text.title, styles.heading]}>{t('home.counselingTitle')}</Text>
      <Text style={[text.body, styles.caption]}>{t('home.visitModes')}</Text>
      <View style={featureStyles.spacer} />
      <FeatureAction label={t('home.bookNow')} onPress={onBook} testID="home-new-appointment"
        icon={<CalendarPlus size={18} strokeWidth={1.75} color={text.feature.foreground} />} />
    </Tile>
  );
}

const styles = StyleSheet.create({
  hero: { minHeight: 210, flexGrow: 1, gap: sawaaSpacing.xs },
  heading: { fontSize: 22, lineHeight: 31 },
  caption: { fontSize: sawaaType.body.fontSize, lineHeight: 22 },
});
