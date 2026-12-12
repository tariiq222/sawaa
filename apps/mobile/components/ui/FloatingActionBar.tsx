import React from 'react';
import { View } from 'react-native';
import { FloatingCta, type FloatingCtaProps } from './FloatingCta';
import { useDir } from '@/hooks/useDir';
import type { GlassVariant } from '@/theme/components/Glass';
import { sawaaSpacing } from '@/theme/sawaa/tokens';

interface FloatingActionBarProps extends Omit<FloatingCtaProps, 'children'> {
  children: React.ReactNode;
  /** Kept for compatibility; the sheet is always the `frost` recipe. */
  variant?: GlassVariant;
  /** Kept for compatibility; the sheet clips its content. */
  allowOverflow?: boolean;
  /** Kept for compatibility; the sheet already has a solid fallback for reduced transparency. */
  opaqueBackdrop?: boolean;
}

/**
 * Bottom-floating action container for tab-bar-less screens. Lays children
 * out in a logical row inside the floating frost sheet; callers control each
 * child's flex.
 */
export function FloatingActionBar({ children, onHeightChange, summary, secondaryAction }: FloatingActionBarProps) {
  const { row } = useDir();

  return (
    <FloatingCta onHeightChange={onHeightChange} summary={summary} secondaryAction={secondaryAction}>
      <View style={{ flexDirection: row, alignItems: 'center', gap: sawaaSpacing.md }}>
        {children}
      </View>
    </FloatingCta>
  );
}
