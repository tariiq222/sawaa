import React, { useEffect } from 'react';
import { goBackOrHome } from '@/lib/navigation';
import { useIsFocused, useRouter } from 'expo-router';
import { useAppSelector } from '@/hooks/use-redux';
import { getPrimaryRole } from '@/types/auth';
import { useTranslation } from 'react-i18next';

import { AccountScaffold } from '@/components/features/account/AccountScaffold';
import { AccountPreferences } from '@/components/features/account/AccountPreferences';
import { CenterSupportSection } from '@/components/features/account/CenterSupportSection';
import { AboutSection } from '@/components/features/settings/AboutSection';
import { GuestWelcomeCard } from '@/components/features/guest/GuestWelcomeCard';

/**
 * Guest account screen. Mirrors the client account layout (preferences, support,
 * about) so nothing moves after sign-in, with one sign-in card on top.
 */
export default function GuestAccountScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const focused = useIsFocused();
  const { token, user } = useAppSelector(state => state.auth);

  // The account remains under the login stack. Wait for Back to focus it
  // before leaving the guest flow, so login can finish its redirect first.
  useEffect(() => {
    if (!focused || !token || !user) return;
    router.replace(getPrimaryRole(user) === 'client' ? '/(client)/(tabs)/home' : '/(employee)/(tabs)/today');
  }, [focused, token, user, router]);

  if (token && user) return null;
  return (
    <AccountScaffold onBack={() => goBackOrHome(router, '/(guest)/home')} title={t('tabs.profile')}>
      <GuestWelcomeCard onSignIn={() => router.push({ pathname: '/(auth)/login', params: { redirect: '/(client)/account' } })} />
      <AccountPreferences role="guest" />
      <CenterSupportSection />
      <AboutSection />
    </AccountScaffold>
  );
}
