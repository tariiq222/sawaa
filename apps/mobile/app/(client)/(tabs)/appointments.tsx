import React, { useMemo, useState, useCallback } from 'react';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { useTabScrollRef } from '@/hooks/useTabScrollRef';
import { useTabBarInset } from '@/theme/sawaa/useTabBarInset';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { AquaBackground, sawaaRadius, sawaaSpacing } from '@/theme/sawaa';
import { PackageBalanceCard } from '@/components/features/home/PackageBalanceCard';
import { AppointmentRowCard } from '@/components/features/appointments/AppointmentRowCard';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { useClientBookings, clientBookingsKeys } from '@/hooks/queries';
import type { ClientBookingRow } from '@/services/client/bookings';
import { useReduceMotion } from '@/hooks/useA11y';
import { createAppointmentsStyles } from '@/components/features/appointments/appointments.styles';

type TabKey = 'upcoming' | 'past' | 'cancelled';

const TAB_KEYS: TabKey[] = ['upcoming', 'past', 'cancelled'];

export default function AppointmentsScreen() {
  const colors = useSawaaColors();
  const styles = useMemo(() => createAppointmentsStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const tabBarInset = useTabBarInset();
  const scrollRef = useTabScrollRef();
  const dir = useDir();
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  const router = useRouter();
  const f700 = getFontName(dir.locale, '700');
  const [tab, setTab] = useState<TabKey>('upcoming');
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();
  const { data, isLoading, isError, isRefetching, refetch } = useClientBookings({ tab, page, limit: 50 });
  // The unified client API filters tabs server-side by date (upcoming/past by
  // scheduledAt, cancelled by status), so the list is rendered as returned.
  const items = useMemo(() => data?.items ?? [], [data?.items]);

  const showBalance = tab === 'upcoming' && page === 1;
  const onRefresh = () => {
    // Invalidation already refreshes the active tab. Reuse an in-flight read.
    void queryClient.invalidateQueries({ queryKey: clientBookingsKeys.all }, { cancelRefetch: false });
    if (showBalance) void queryClient.invalidateQueries({ queryKey: ['packages', 'purchases'] }, { cancelRefetch: false });
  };

  const renderItem = useCallback(({ item: b, index }: { item: ClientBookingRow; index: number }) => (
    <Animated.View
      entering={reduceMotion ? undefined : FadeInDown.duration(500).easing(Easing.out(Easing.cubic))}
      style={styles.cardWrap}
    >
      <AppointmentRowCard
        booking={b}
        showJoin={tab === 'upcoming'}
        featured={tab === 'upcoming' && page === 1 && index === 0}
        onPress={() => router.push(`/(client)/appointment/${b.id}`)}
      />
    </Animated.View>
  // `colors` is listed so rows re-render when the palette changes (guarded by dark-screen-colors.test).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [colors, styles, reduceMotion, router, tab, page]);

  const emptyTitle = tab === 'upcoming'
    ? t('appointments.noUpcoming')
    : tab === 'past' ? t('appointments.noPast') : t('appointments.noCancelled');

  const ListHeader = useMemo(() => (
    <View style={styles.header}>
      <Text accessibilityRole="header" style={[styles.title, { fontFamily: f700, textAlign: dir.textAlign }]}>
        {t('appointments.title')}
      </Text>
      <View style={[styles.tabs, { flexDirection: dir.row }]}>
        {TAB_KEYS.map((key) => (
          <Chip
            key={key}
            label={t(`appointments.${key}`)}
            selected={tab === key}
            onPress={() => { setTab(key); setPage(1); }}
          />
        ))}
      </View>
      {showBalance ? <PackageBalanceCard /> : null}
    </View>
  ), [styles, dir, f700, t, tab, showBalance]);

  const ListEmpty = useMemo(() => {
    if (isLoading) {
      return (
        <View style={styles.skeletonWrap}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={`appt-skeleton-${i}`} height={96} radius={sawaaRadius.tile} />
          ))}
        </View>
      );
    }
    if (isError) {
      return (
        <EmptyState
          icon="cloud-offline-outline"
          tone="danger"
          title={t('appointments.loadFailed')}
          description={t('appointments.loadFailedHint')}
          actionLabel={t('common.retry')}
          onAction={() => refetch()}
        />
      );
    }
    return (
      <EmptyState
        icon="calendar-outline"
        title={emptyTitle}
        description={t('appointments.noAppointmentsHint')}
        actionLabel={t('appointments.bookNew')}
        onAction={() => router.navigate('/(client)/(tabs)/clinics-tab')}
      />
    );
  }, [styles, emptyTitle, isError, isLoading, refetch, router, t]);

  return (
    <AquaBackground>
      <FlatList
        ref={scrollRef}
        data={items}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + sawaaSpacing.sm, paddingBottom: tabBarInset }]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={ListHeader}
        ListEmptyComponent={ListEmpty}
        ListFooterComponent={
          <View style={[styles.pageControls, { flexDirection: dir.row }]}>
            {page > 1 && (
              <Pressable accessibilityRole="button" onPress={() => setPage((value) => value - 1)} style={styles.pageButton}>
                <Text style={[styles.pageButtonText, { fontFamily: getFontName(dir.locale, '600') }]}>{t('common.back')}</Text>
              </Pressable>
            )}
            {data?.meta.hasNextPage && (
              <Pressable accessibilityRole="button" onPress={() => setPage((value) => value + 1)} style={styles.pageButton}>
                <Text style={[styles.pageButtonText, { fontFamily: getFontName(dir.locale, '600') }]}>{t('common.next')}</Text>
              </Pressable>
            )}
          </View>
        }
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={onRefresh}
            tintColor={colors.teal[600]}
            accessibilityLabel={t('a11y.refreshAppointments')}
          />
        }
        scrollEventThrottle={16}
      />
    </AquaBackground>
  );
}
