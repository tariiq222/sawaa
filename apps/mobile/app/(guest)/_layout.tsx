import React from 'react';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { FloatingTabBar, tabBarIconFor } from '@/components/ui/FloatingTabBar';
import { tabIcons } from '@/theme/sawaa/tabIcons';

export default function GuestTabsLayout() {
  const { t } = useTranslation();

  // Declared in logical order; FloatingTabBar mirrors the row for Arabic.
  const tabs = [
    { name: 'home', icon: tabIcons.house, label: t('tabs.home') },
    { name: 'appointments', icon: tabIcons.calendar, label: t('tabs.appointments') },
    { name: 'explore', icon: tabIcons.grid, label: t('tabs.explore') },
    { name: 'guest-account', icon: tabIcons.account, label: t('tabs.profile') },
  ];

  return (
    <Tabs tabBar={(props) => <FloatingTabBar {...props} />} screenOptions={{ headerShown: false }}>
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{ title: tab.label, tabBarIcon: tabBarIconFor(tab.icon) }}
        />
      ))}
    </Tabs>
  );
}
