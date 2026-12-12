import React from 'react';
import { StyleSheet } from 'react-native';

import { AquaBackground } from '@/theme/sawaa';
import { BlurTarget, BlurTargetProvider } from '@/theme/sawaa/BlurTargetContext';

interface BookingScreenFrameProps {
  /** The scrolling content; live glass blurs it on Android. */
  children: React.ReactNode;
  /** Live surfaces (the floating sheet). Rendered outside the blur target. */
  footer?: React.ReactNode;
}

/** Ground for the booking screens, with the Android live-blur contract wired up. */
export function BookingScreenFrame({ children, footer }: BookingScreenFrameProps) {
  return (
    <AquaBackground>
      <BlurTargetProvider>
        <BlurTarget style={styles.target}>{children}</BlurTarget>
        {footer}
      </BlurTargetProvider>
    </AquaBackground>
  );
}

const styles = StyleSheet.create({ target: { flex: 1 } });
