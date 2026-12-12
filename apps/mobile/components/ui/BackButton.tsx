import React from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';

import { IconButton } from '@/components/ui/IconButton';
import { useDir } from '@/hooks/useDir';

export function BackButton({
  onPress,
  style,
  testID,
  accessibilityLabel,
  live,
}: {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  /** Real backdrop blur, for headers that content scrolls beneath. */
  live?: boolean;
}) {
  const { t } = useTranslation();
  const dir = useDir();
  const Icon = dir.isRTL ? ChevronRight : ChevronLeft;

  return (
    <IconButton
      live={live}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      accessibilityLabel={accessibilityLabel ?? t('a11y.buttonBack')}
      testID={testID}
      style={[styles.button, style]}
      icon={(color) => <Icon size={22} color={color} strokeWidth={1.75} />}
    />
  );
}

const styles = StyleSheet.create({
  button: { alignSelf: 'flex-start' },
});
