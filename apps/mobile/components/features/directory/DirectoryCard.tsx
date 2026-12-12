import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';

import { AppButton } from '@/components/ui/AppButton';
import { Pill, type PillTone } from '@/components/ui/Pill';
import { Thumb } from '@/components/ui/Thumb';
import { Tile } from '@/components/ui/Tile';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

import { InitialsDisc } from './InitialsDisc';

export interface DirectoryPill {
  label: string;
  tone?: PillTone;
}

export interface DirectoryCardProps {
  title: string;
  subtitle?: string | null;
  imageUri?: string | null;
  /** When set, the leading slot is a square thumb with this glyph instead of the initials disc. */
  placeholderIcon?: LucideIcon;
  pills?: DirectoryPill[];
  /** One quiet line under the pills, e.g. "available today" or a price. */
  meta?: { icon: LucideIcon; text: string } | null;
  onPress: () => void;
  /** Separately pressable link under the card text (e.g. "View profile"); does not trigger `onPress`. */
  secondaryAction?: { primaryLabel: string; label: string; onPress: () => void; accessibilityLabel?: string } | null;
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * Solid list tile for practitioners: round photo (or initials) on the start side,
 * text column, chevron on the end side.
 */
export function DirectoryCard({
  title, subtitle, imageUri, placeholderIcon, pills = [], meta, onPress, secondaryAction, accessibilityLabel, testID,
}: DirectoryCardProps) {
  const colors = useSawaaColors();
  const dir = useDir();
  const Forward = dir.isRTL ? ChevronLeft : ChevronRight;
  const MetaIcon = meta?.icon;
  const identity = (
    <Tile
      onPress={onPress}
      accessibilityLabel={accessibilityLabel ?? [title, subtitle].filter(Boolean).join(', ')}
      testID={testID}
      padding={secondaryAction ? 0 : sawaaSpacing.md}
    >
      <View style={[styles.row, { flexDirection: dir.row }]}>
        {placeholderIcon ? (
          <Thumb uri={imageUri} width={64} height={64} icon={placeholderIcon} />
        ) : (
          <InitialsDisc uri={imageUri} name={title} size={56} />
        )}
        <View style={styles.body}>
          <Text numberOfLines={1} style={[styles.title, { color: colors.ink[900], fontFamily: getFontName(dir.locale, '700'), textAlign: dir.textAlign }]}>
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={2} style={[styles.subtitle, { color: colors.ink[500], fontFamily: getFontName(dir.locale, '400'), textAlign: dir.textAlign }]}>
              {subtitle}
            </Text>
          ) : null}
          {pills.length > 0 ? (
            <View style={[styles.pills, { flexDirection: dir.row }]}>
              {pills.map((pill) => <Pill key={pill.label} label={pill.label} tone={pill.tone} />)}
            </View>
          ) : null}
          {meta && MetaIcon ? (
            <View style={[styles.meta, { flexDirection: dir.row }]}>
              <MetaIcon size={16} color={colors.ink[500]} strokeWidth={1.75} />
              <Text numberOfLines={1} style={[styles.metaText, { color: colors.ink[700], fontFamily: getFontName(dir.locale, '400') }]}>{meta.text}</Text>
            </View>
          ) : null}
        </View>
        {!secondaryAction ? <Forward size={18} color={colors.ink[500]} strokeWidth={1.75} /> : null}
      </View>
    </Tile>
  );
  if (!secondaryAction) return identity;

  return (
    <Tile padding={sawaaSpacing.md}>
      {identity}
      <View style={[styles.actions, { flexDirection: dir.row }]}>
        <AppButton
          size="sm"
          label={secondaryAction.primaryLabel}
          accessibilityLabel={`${secondaryAction.primaryLabel}, ${title}`}
          onPress={onPress}
          style={styles.book}
          labelStyle={styles.bookText}
        />
        <Pressable
          onPress={secondaryAction.onPress}
          accessibilityRole="link"
          accessibilityLabel={secondaryAction.accessibilityLabel ?? secondaryAction.label}
          style={styles.link}
        >
          <Text style={[styles.linkText, { color: colors.teal[700], fontFamily: getFontName(dir.locale, '600') }]}>
            {secondaryAction.label}
          </Text>
        </Pressable>
      </View>
    </Tile>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', gap: sawaaSpacing.md },
  body: { flex: 1, minWidth: 0, gap: 4 },
  title: { fontSize: sawaaType.subheading.fontSize - 2, lineHeight: 22 },
  subtitle: { fontSize: sawaaType.bodySm.fontSize, lineHeight: sawaaType.bodySm.lineHeight },
  pills: { flexWrap: 'wrap', gap: 6 },
  meta: { alignItems: 'center', gap: 6 },
  actions: { alignItems: 'center', gap: sawaaSpacing.md, marginTop: sawaaSpacing.sm, flexWrap: 'wrap' },
  book: { flexGrow: 1, flexBasis: 144 },
  bookText: { fontSize: 15 },
  link: { flexGrow: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontSize: 14, textDecorationLine: 'underline' },
  metaText: { flexShrink: 1, fontSize: 13 },
});
