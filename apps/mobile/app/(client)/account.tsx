import React, { useState } from 'react';
import { goBackOrHome } from '@/lib/navigation';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ticket } from 'lucide-react-native';

import { AccountScaffold } from '@/components/features/account/AccountScaffold';
import { AccountHeaderCard, type AccountStat } from '@/components/features/account/AccountHeaderCard';
import { AccountPreferences } from '@/components/features/account/AccountPreferences';
import { CenterSupportSection } from '@/components/features/account/CenterSupportSection';
import { SignOutRow } from '@/components/features/account/SignOutRow';
import { AboutSection } from '@/components/features/settings/AboutSection';
import { MenuGroup } from '@/components/ui/MenuGroup';
import { useDir } from '@/hooks/useDir';
import { useAppSelector } from '@/hooks/use-redux';
import { useSummary } from '@/hooks/queries';
import { formatCurrencyAmount } from '@/lib/currency-display';

function formatLastVisit(iso: string | null, isRTL: boolean): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat(isRTL ? 'ar-SA' : 'en-US', { calendar: 'gregory', day: 'numeric', month: 'short' }).format(new Date(iso));
}

/**
 * Client account screen. Everything the client owns sits on this one screen:
 * identity (opens personal details), packages balance, preferences, support,
 * about, and sign-out. Only personal details and packages open a new page.
 */
export default function AccountTabScreen() {
  const { t } = useTranslation();
  const dir = useDir();
  const router = useRouter();
  const user = useAppSelector((s) => s.auth.user);
  const summaryQuery = useSummary();
  const summary = summaryQuery.data ?? null;
  const [refreshing, setRefreshing] = useState(false);

  // Never fall back to the stored email: legacy client emails are often
  // unverified and may not belong to this person.
  const displayName = user ? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || user.name || '—' : '—';

  const onRefresh = async () => {
    setRefreshing(true);
    try { await summaryQuery.refetch(); } finally { setRefreshing(false); }
  };

  const stats: AccountStat[] = [
    { key: 'sessions', value: summary ? (dir.isRTL ? summary.totalBookings.toLocaleString('ar-SA') : String(summary.totalBookings)) : '—', label: t('profile.sessions'), direction: 'ltr' },
    { key: 'lastVisit', value: summary ? formatLastVisit(summary.lastVisit, dir.isRTL) : '—', label: t('profile.lastVisit') },
    // outstandingBalance is integer halalas.
    { key: 'outstanding', value: summary ? formatCurrencyAmount(summary.outstandingBalance, 'SAR', dir.isRTL) : '—', label: t('profile.outstanding'), direction: 'ltr' },
  ];

  return (
    <AccountScaffold onBack={() => goBackOrHome(router, '/(client)/(tabs)/home')} title={t('profile.title')} refreshing={refreshing} onRefresh={() => { void onRefresh(); }}>
      <AccountHeaderCard
        name={displayName}
        secondary={user?.phone ?? undefined}
        avatarUrl={user?.avatarUrl}
        onEdit={() => router.push('/(client)/settings-profile')}
        stats={stats}
        statsLoading={!summary && summaryQuery.isPending}
        statsError={summaryQuery.isError}
        onRetryStats={() => { void summaryQuery.refetch(); }}
      />
      <MenuGroup entries={[{
        key: 'packages',
        icon: Ticket,
        label: t('profile.myPackages'),
        description: t('profile.myPackagesHint'),
        onPress: () => router.push('/(client)/packages/purchases'),
      }]} />
      <AccountPreferences role="client" />
      <CenterSupportSection />
      <AboutSection />
      <SignOutRow />
    </AccountScaffold>
  );
}
