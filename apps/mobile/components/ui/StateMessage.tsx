import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';

import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { SecondaryButton } from './SecondaryButton';
import { PrimaryButton } from '@/theme/sawaa/PrimaryButton';
import { getSawaaRoles, sawaaSpacing, sawaaType, withAlpha } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { useTheme } from '@/theme/useTheme';

export type StateTone = 'error' | 'offline' | 'neutral';

export interface StateAction {
  label: string;
  onPress: () => void;
}

interface StateMessageProps {
  icon: LucideIcon;
  tone: StateTone;
  title: string;
  description?: string;
  /** Filled capsule (retry). Rendered only when it has a label and a handler. */
  primaryAction?: StateAction;
  /** Outlined capsule (clear search). */
  secondaryAction?: StateAction;
}

const CIRCLE = 96;
const GLYPH = 44;
const DESCRIPTION_MAX_WIDTH = 290;

/**
 * Shared layout for the full-screen state boards (error, offline, no results):
 * tinted 96 circle with a Lucide glyph, title, muted description, one action.
 * Presentational only; callers pass already-localized strings.
 */
export function StateMessage({ icon: Icon, tone, title, description, primaryAction, secondaryAction }: StateMessageProps) {
  const colors = useSawaaColors();
  const { locale, writingDirection } = useDir();
  const { scheme } = useTheme();
  const roles = getSawaaRoles(scheme);

  const palette = {
    error: { bg: withAlpha(colors.accent.coral, 0.18), glyph: colors.accent.coral },
    offline: { bg: withAlpha(colors.accent.amber, 0.22), glyph: colors.ink[900] },
    neutral: { bg: withAlpha(roles.action.fill, 0.28), glyph: roles.selection.fill },
  }[tone];

  return (
    <View style={styles.root}>
      <View style={styles.message}>
        <View style={[styles.circle, { backgroundColor: palette.bg }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Icon size={GLYPH} color={palette.glyph} strokeWidth={2} />
        </View>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.ink[900], fontFamily: getFontName(locale, '700'), writingDirection }]}
        >
          {title}
        </Text>
        {description ? (
          <Text style={[styles.description, { color: colors.ink[700], fontFamily: getFontName(locale, '400'), writingDirection }]}>
            {description}
          </Text>
        ) : null}
      </View>
      {primaryAction?.label && primaryAction.onPress ? (
        <PrimaryButton label={primaryAction.label} onPress={primaryAction.onPress} fontFamily={getFontName(locale, '700')} style={styles.action} />
      ) : null}
      {secondaryAction?.label && secondaryAction.onPress ? (
        <SecondaryButton label={secondaryAction.label} onPress={secondaryAction.onPress} style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', paddingVertical: sawaaSpacing['3xl'], paddingHorizontal: sawaaSpacing.lg },
  message: { alignItems: 'center', gap: 12 },
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 8, fontSize: sawaaType.flowTitle.fontSize, lineHeight: sawaaType.flowTitle.lineHeight, fontWeight: '700', textAlign: 'center' },
  description: { fontSize: sawaaType.body.fontSize + 1, lineHeight: 24, textAlign: 'center', maxWidth: DESCRIPTION_MAX_WIDTH },
  action: { alignSelf: 'stretch', marginTop: 20 },
});
