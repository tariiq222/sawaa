import React from 'react';
import { Tabs } from 'expo-router';
import { CalendarDays, Hospital, House, Ticket, UsersRound } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { FloatingTabBar } from '@/components/ui/FloatingTabBar';
import { tabScreenLayout } from '@/hooks/useTabScrollRef';

const tabs = [
  { name: 'home', icon: House, label: 'tabs.home' },
  { name: 'clinics-tab', icon: Hospital, label: 'clinics.title' },
  { name: 'specialists-tab', icon: UsersRound, label: 'guest.therapists' },
  { name: 'packages-tab', icon: Ticket, label: 'guest.packages' },
  { name: 'appointments', icon: CalendarDays, label: 'tabs.myAppointments' },
] as const;

export default function VisitorTabs() {
  const { t } = useTranslation();
  return (
    <Tabs initialRouteName="home" screenLayout={tabScreenLayout}
      tabBar={props => <FloatingTabBar {...props} />} screenOptions={{ headerShown: false }}>
      {tabs.map(({ name, label, icon: Icon }) => (
        <Tabs.Screen key={name} name={name} options={{
          title: t(label),
          tabBarIcon: ({ color, size, focused }) => <Icon color={color} size={size} strokeWidth={focused ? 2.1 : 1.75} />,
        }} />
      ))}
    </Tabs>
  );
}
