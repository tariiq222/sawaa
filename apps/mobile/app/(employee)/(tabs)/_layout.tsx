import React from 'react';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { tabScreenLayout } from '@/hooks/useTabScrollRef';
import { FloatingTabBar, tabBarIconFor } from '@/components/ui/FloatingTabBar';
import { tabIcons } from '@/theme/sawaa/tabIcons';

export default function EmployeeTabsLayout() {
  const { t } = useTranslation();

  // Declared in logical order; FloatingTabBar mirrors the row for Arabic.
  const tabs = [
    { name: 'today', icon: tabIcons.sun, label: t('tabs.today') },
    { name: 'calendar', icon: tabIcons.calendar, label: t('tabs.calendar') },
    { name: 'clients', icon: tabIcons.users, label: t('tabs.clients') },
    { name: 'profile', icon: tabIcons.account, label: t('tabs.profile') },
  ];

  return (
    <Tabs screenLayout={tabScreenLayout} tabBar={(props) => <FloatingTabBar {...props} />} screenOptions={{ headerShown: false }}>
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
