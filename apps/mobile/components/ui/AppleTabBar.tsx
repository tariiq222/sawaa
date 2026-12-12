import React, { useState } from 'react';
import { Platform, type NativeSyntheticEvent, type StyleProp, type ViewStyle } from 'react-native';
import { requireNativeView, requireOptionalNativeModule } from 'expo';

import { useDir } from '@/hooks/useDir';
import { useTheme } from '@/theme/useTheme';
import { TAB_BAR_HEIGHT } from '@/theme/sawaa/useTabBarInset';

type Tab = {
  key: string;
  label: string;
  symbol: string;
  accessibilityLabel?: string;
  testID?: string;
  onPress: () => boolean | void;
};

interface NativeProps {
  tabs: Record<string, string>[];
  selectedKey?: string;
  rtl: boolean;
  dark: boolean;
  onTabSelect: (event: NativeSyntheticEvent<{ key: string }>) => void;
  style: StyleProp<ViewStyle>;
  testID?: string;
}

const NativeBar = Platform.OS === 'ios' && Number.parseInt(String(Platform.Version), 10) >= 26 &&
  requireOptionalNativeModule('SawaaTabs') ? requireNativeView<NativeProps>('SawaaTabs') : null;

export const hasAppleTabs = NativeBar !== null;

/** A single UITabBar owns the entire interaction, including the selected item. */
export function AppleTabBar({ items, selected, style, testID }: {
  items: Tab[];
  selected?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { isRTL } = useDir();
  const { scheme } = useTheme();
  const [revision, setRevision] = useState(0);
  if (!NativeBar) return null;
  return (
    <NativeBar
      key={revision}
      testID={testID}
      tabs={items.map(({ key, label, symbol, accessibilityLabel, testID: id }) => ({
        key, title: label, symbol, accessibilityLabel: accessibilityLabel ?? label, testID: id ?? key,
      }))}
      selectedKey={selected}
      rtl={isRTL}
      dark={scheme === 'dark'}
      style={[{ height: TAB_BAR_HEIGHT }, style]}
      onTabSelect={({ nativeEvent }) => {
        const item = items.find(candidate => candidate.key === nativeEvent.key);
        // UIKit has already highlighted the item. Restore the router selection on veto.
        if (!item || item.onPress() === false) setRevision(value => value + 1);
      }}
    />
  );
}
