import React, { createContext, useCallback, useContext, useRef } from 'react';
import type { FlatList, ScrollView } from 'react-native';
import { useScrollToTop } from '@react-navigation/native';

type TabList = ScrollView | Pick<FlatList<unknown>, 'scrollToOffset'>;
const TabScrollContext = createContext<React.RefCallback<TabList> | null>(null);

/** Each scene owns one vertical list. Never reset another tab or a nested carousel. */
function TabScrollProvider({ children }: React.PropsWithChildren) {
  const list = useRef<TabList>(null);
  useScrollToTop(list);
  const register = useCallback((node: TabList | null) => { list.current = node; }, []);
  return <TabScrollContext.Provider value={register}>{children}</TabScrollContext.Provider>;
}

export function tabScreenLayout({ children }: React.PropsWithChildren) {
  return <TabScrollProvider>{children}</TabScrollProvider>;
}

export function useTabScrollRef() {
  return useContext(TabScrollContext);
}
