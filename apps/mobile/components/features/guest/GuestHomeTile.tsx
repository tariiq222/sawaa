import React from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { FeatureAction, featureStyles, useFeatureText } from '@/components/features/home/FeatureTileParts';
import { Tile } from '@/components/ui/Tile';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';

const welcomeSize = { fontSize: sawaaType.subheading.fontSize, lineHeight: sawaaType.subheading.lineHeight };

/**
 * Guest version of the home feature tile: what signing in unlocks and the one sign-in action.
 * The caller owns the destination.
 */
export function GuestHomeTile({ onSignIn }: { onSignIn: () => void }) {
  const { t } = useTranslation();
  const text = useFeatureText();
  return (
    <Tile variant="feature" padding={sawaaSpacing.md} style={featureStyles.tile} testID="guest-home-tile">
      <View style={[featureStyles.topRow, { flexDirection: text.dir.row }]}>
        <Text style={text.kicker}>{t('home.centerName')}</Text>
      </View>
      <Text accessibilityRole="header" style={[text.title, welcomeSize]}>{t('guest.homeWelcome')}</Text>
      <View style={featureStyles.spacer} />
      <FeatureAction label={t('guest.signInOrRegister')} onPress={onSignIn} testID="guest-home-sign-in" />
    </Tile>
  );
}
