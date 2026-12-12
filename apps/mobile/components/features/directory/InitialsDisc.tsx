import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { initialsOf } from '@/components/features/home/TherapistsRow';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

interface InitialsDiscProps {
  /** The practitioner's own photo; without one (or if it fails to load) the initials show. */
  uri?: string | null;
  name: string;
  size?: number;
  /** Describes the photo for screen readers; the initials fallback is decorative. */
  accessibilityLabel?: string;
}

/** Round practitioner avatar: the real photo, else the initials of the name (never a stock face). */
export function InitialsDisc(props: InitialsDiscProps) {
  // Each URI owns its load state, so a late error cannot hide a newer photo.
  return <InitialsDiscContent key={props.uri ?? 'none'} {...props} />;
}

function InitialsDiscContent({ uri, name, size = 56, accessibilityLabel }: InitialsDiscProps) {
  const colors = useSawaaColors();
  const dir = useDir();
  const [failed, setFailed] = useState(false);
  const box = { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.teal[100] };
  if (uri && !failed) {
    return (
      <Image
        source={{ uri }}
        resizeMode="cover"
        onError={() => setFailed(true)}
        accessible={Boolean(accessibilityLabel)}
        accessibilityLabel={accessibilityLabel}
        style={[styles.shrink, box]}
      />
    );
  }
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.shrink, styles.disc, box]}>
      <Text style={[styles.initials, { color: colors.teal[700], fontFamily: getFontName(dir.locale, '700') }]}>{initialsOf(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 0, overflow: 'hidden' },
  disc: { alignItems: 'center', justifyContent: 'center' },
  initials: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight },
});
