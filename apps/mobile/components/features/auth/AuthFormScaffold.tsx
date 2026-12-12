import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AquaBackground } from '@/theme/sawaa';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { PhotoTile } from '@/components/ui/PhotoTile';
import { Tile } from '@/components/ui/Tile';
import { sawaaPhotos } from '@/assets/photos';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';

const PHOTO_HEIGHT = 140;

/** Safe padding and keyboard handling for auth content; navigation stays with callers. */
export function AuthFormScaffold({ children, title, onBack, photo = false }: {
  children: React.ReactNode; title?: string; onBack?: () => void;
  /** Centre photo above the form; only for the entry screen where it still leaves the form in view. */
  photo?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const dir = useDir();
  const colors = useSawaaColors();
  return <AquaBackground>
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + sawaaSpacing.md, paddingBottom: insets.bottom + sawaaSpacing['2xl'] }]}>
        {onBack ? <ScreenHeader title={title ?? ''} onBack={onBack} /> : title ? <Text accessibilityRole="header" style={{
          color: colors.ink[900], fontSize: sawaaType.screenTitle.fontSize, lineHeight: sawaaType.screenTitle.lineHeight,
          fontFamily: getFontName(dir.locale, sawaaType.screenTitle.weight), textAlign: dir.textAlign, writingDirection: dir.writingDirection,
        }}>{title}</Text> : null}
        {photo ? <PhotoTile source={sawaaPhotos.hero} height={PHOTO_HEIGHT} /> : null}
        <Tile variant="glass" style={styles.form}>{children}</Tile>
      </ScrollView>
    </KeyboardAvoidingView>
  </AquaBackground>;
}
const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: sawaaSpacing.lg, gap: sawaaSpacing.bento },
  form: { gap: sawaaSpacing.lg },
});
