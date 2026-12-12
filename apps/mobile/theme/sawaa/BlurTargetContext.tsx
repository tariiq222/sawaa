import React, { createContext, useContext, useRef, type RefObject } from 'react';
import { Platform, View, type ViewProps } from 'react-native';
import { BlurTargetView } from 'expo-blur';

type BlurTargetRef = RefObject<View | null>;

const BlurTargetContext = createContext<BlurTargetRef | null>(null);

/**
 * Android live blur needs to know which view to blur. Wrap a screen in this
 * provider, put the scrolling content inside `<BlurTarget>`, and render live
 * glass surfaces (tab bar, floating sheet) as siblings OUTSIDE the target.
 * Without a provider, live surfaces on Android use the raised-alpha fill.
 * iOS ignores the target entirely.
 */
export function BlurTargetProvider({ children }: { children: React.ReactNode }) {
  const targetRef = useRef<View | null>(null);
  return <BlurTargetContext.Provider value={targetRef}>{children}</BlurTargetContext.Provider>;
}

/** The ref a live GlassSurface blurs on Android, or null outside a provider. */
export function useBlurTarget(): BlurTargetRef | null {
  return useContext(BlurTargetContext);
}

/** Marks the content that live glass blurs. A plain View on iOS and web. */
export function BlurTarget({ children, ...rest }: ViewProps) {
  const targetRef = useBlurTarget();
  if (Platform.OS === 'android' && targetRef) {
    return <BlurTargetView ref={targetRef} {...rest}>{children}</BlurTargetView>;
  }
  return <View {...rest}>{children}</View>;
}
