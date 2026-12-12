import React from 'react';
import { StyleSheet, View, ViewProps } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { useTheme } from '../useTheme';
import { ambientBlobs, getSawaaRoles, type AmbientBlob } from './tokens';

interface Props extends ViewProps {
  variant?: 'aqua' | 'dark';
  children?: React.ReactNode;
}

function Blob({ blob, id }: { blob: AmbientBlob; id: string }) {
  const box = blob.size + blob.spread * 2;
  const center = box / 2;
  const { top, bottom, left, right } = blob;
  return (
    <Svg
      width={box}
      height={box}
      pointerEvents="none"
      style={{ position: 'absolute', top, bottom, left, right }}
    >
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={blob.color} stopOpacity={blob.opacity} />
          <Stop offset="0.45" stopColor={blob.color} stopOpacity={blob.opacity * 0.6} />
          <Stop offset="1" stopColor={blob.color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={center} cy={center} r={center} fill={`url(#${id})`} />
    </Svg>
  );
}

/**
 * Shared ground: the flat brand ground plus three soft ambient blobs that give
 * glass something to refract. Decorative only, and placed in physical (not
 * start/end) coordinates so it does not flip with the language.
 */
export function AquaBackground({ variant = 'aqua', style, children, ...rest }: Props) {
  const { scheme, isHydrated } = useTheme();
  const appearance = variant === 'dark' || scheme === 'dark' ? 'dark' : 'light';
  const roles = getSawaaRoles(appearance);
  return (
    <View style={[styles.root, { backgroundColor: roles.background }, style]} {...rest}>
      {isHydrated !== false ? (
        <View
          testID="aqua-ambient"
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={StyleSheet.absoluteFill}
        >
          {ambientBlobs[appearance].map((blob, index) => (
            <Blob key={blob.color} blob={blob} id={`aqua-blob-${appearance}-${index}`} />
          ))}
        </View>
      ) : null}
      <View
        style={[
          styles.content,
          // useDir owns mirroring; native RTL would reverse it a second time.
          { direction: 'ltr' },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  content: { flex: 1 },
});
