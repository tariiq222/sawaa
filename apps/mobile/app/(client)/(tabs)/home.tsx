import React, { useState } from 'react';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { useTabScrollRef } from '@/hooks/useTabScrollRef';
import { useTabBarInset } from '@/theme/sawaa/useTabBarInset';
import { sawaaSpacing } from '@/theme/sawaa/tokens';
import { BackHandler, Keyboard, RefreshControl, ScrollView, StyleSheet } from 'react-native';
import Animated, { Easing, withDelay, withTiming } from 'react-native-reanimated';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AquaBackground } from '@/theme/sawaa';
import { useDir } from '@/hooks/useDir';
import { useAppSelector } from '@/hooks/use-redux';
import { getPrimaryRole } from '@/types/auth';
import { getFontName } from '@/theme/fonts';
import { useHome, useMobileHomeCards, usePackagePurchases } from '@/hooks/queries';
import { useDirectoryContent, type SearchMode } from '@/hooks/queries/useDirectoryContent';
import { HomeCardsCarousel } from '@/components/features/home/HomeCardsCarousel';
import { HomeDiscoveryRows } from '@/components/features/home/HomeDiscoveryRows';
import { HomeDirectory } from '@/components/features/home/HomeDirectory';
import { directoryHref } from '@/lib/visitor-navigation';
import { HomeSectionState } from '@/components/features/home/HomeSectionState';
import { RepeatVisit } from '@/components/features/home/RepeatVisit';
import { HomeSearch, HomeShortcuts } from '@/components/features/home/HomeShortcuts';
import { HomeFeatureRow } from '@/components/features/home/HomeFeatureRow';
import { HomeNewAppointmentTile } from '@/components/features/home/HomeNewAppointmentTile';
import { GuestHomeTile } from '@/components/features/guest/GuestHomeTile';
import { PackageBalanceCard } from '@/components/features/home/PackageBalanceCard';
import { HomeTopBar } from '@/components/features/home/HomeTopBar';
import { UpNextCard } from '@/components/features/home/UpNextCard';
import { isPortalBookingLive, nextPortalBooking, portalBookingEndInstant, portalBookingInstant } from '@/lib/portal-booking-time';
import { useReduceMotion } from '@/hooks/useA11y';
import { useClientEmailPrompt } from '@/hooks/useClientEmailPrompt';


// Only translate the surface: animating opacity on a parent can flatten iOS glass.
function rise(delay: number) {
  return () => {
    'worklet';
    return {
      initialValues: { transform: [{ translateY: 7 }] },
      animations: { transform: [{ translateY: withDelay(delay, withTiming(0, {
        duration: 240, easing: Easing.out(Easing.cubic),
      })) }] },
    };
  };
}
const heroEntry = rise(0);
const primaryEntry = rise(35);
const shortcutsEntry = rise(70);

export default function HomeScreen() {
  const colors = useSawaaColors();
  const insets = useSafeAreaInsets();
  const tabBarInset = useTabBarInset();
  const scrollRef = useTabScrollRef();
  const dir = useDir();
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  useClientEmailPrompt();
  const { token, user } = useAppSelector((s) => s.auth);
  const isClient = Boolean(token && user && getPrimaryRole(user) === 'client');
  const f600 = getFontName(dir.locale, '600');
  const f700 = getFontName(dir.locale, '700');
  const firstName = user?.firstName?.trim() ?? '';

  const hour = new Date().getHours();
  const greeting = hour >= 5 && hour < 12 ? t('home.greetingMorning') : t('home.greetingEvening');

  const homeQuery = useHome(isClient);
  const router = useRouter();
  const cards = useMobileHomeCards();
  const [searchMode, setSearchMode] = useState<SearchMode | null>(null);
  const scroll = React.useRef<ScrollView>(null);
  const directory = useDirectoryContent(searchMode);
  const startBooking = () => router.navigate(directoryHref(directory.startWithSpecialist ? 'SPECIALISTS' : 'CLINICS', isClient));
  const register = React.useCallback((node: ScrollView | null) => {
    scroll.current = node;
    scrollRef?.(node);
  }, [scrollRef]);
  const openSearch = (mode: SearchMode) => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    setSearchMode(mode);
  };
  const closeSearch = React.useCallback(() => {
    Keyboard.dismiss();
    setSearchMode(null);
  }, []);
  useFocusEffect(React.useCallback(() => {
    if (!searchMode) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { closeSearch(); return true; });
    return () => sub.remove();
  }, [searchMode, closeSearch]));
  const packagePurchasesQuery = usePackagePurchases(isClient);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(Date.now);
  const nextBooking = nextPortalBooking(homeQuery.data?.upcomingBookings ?? [], now);
  // Next time the card must change: the start while upcoming, the end while live.
  const nextBoundaryIso = nextBooking
    ? (isPortalBookingLive(nextBooking, now) ? portalBookingEndInstant(nextBooking) : portalBookingInstant(nextBooking))
    : null;
  const nextAt = nextBoundaryIso ? new Date(nextBoundaryIso).getTime() : null;
  const { refetch: refetchHome } = homeQuery;
  // Tab screens stay mounted. Read the latest flags on focus without re-subscribing on every render.
  const publicQueries = React.useRef(directory.queries);
  React.useEffect(() => { publicQueries.current = directory.queries; }, [directory.queries]);
  useFocusEffect(React.useCallback(() => {
    setNow(Date.now());
    if (isClient) void refetchHome({ cancelRefetch: false });
    for (const query of publicQueries.current) {
      if (query.isStale && !query.isFetching) void query.refetch();
    }
  }, [isClient, refetchHome]));
  React.useEffect(() => {
    if (!isClient || nextAt === null) return;
    const timer = setTimeout(() => {
      setNow(Date.now());
      void refetchHome();
    }, Math.min(Math.max(nextAt - Date.now(), 1), 2_147_483_647));
    return () => clearTimeout(timer);
  }, [isClient, nextAt, refetchHome]);
  const loading = homeQuery.isLoading;

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        ...directory.queries.map(query => query.refetch()),
        cards.refetch(),
        ...(isClient ? [homeQuery.refetch(), packagePurchasesQuery.refetch()] : []),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <AquaBackground>
      <ScrollView testID="home-scroll" ref={register} keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 8, paddingBottom: tabBarInset }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.teal[600]} />}
      >
        {!searchMode ? (
          <>
            <HomeTopBar
              f600={f600}
              isClient={isClient}
              avatarUrl={user?.avatarUrl}
              greeting={firstName ? `${greeting}${dir.isRTL ? '،' : ','} ${firstName}` : greeting}
            />

            <HomeSearch onPress={() => openSearch('all')} />
            {isClient && (loading || nextBooking || homeQuery.isError) ? (
              <Animated.View entering={reduceMotion ? undefined : heroEntry}>
                <HomeFeatureRow>
                  <UpNextCard
                    loading={loading}
                    retrying={homeQuery.isFetching}
                    error={homeQuery.isError}
                    hasData={Boolean(homeQuery.data)}
                    onRetry={() => { void homeQuery.refetch(); }}
                    booking={nextBooking}
                    now={now}
                    dir={dir}
                    f600={f600}
                    f700={f700}
                  />
                </HomeFeatureRow>
              </Animated.View>
            ) : null}

            <HomeSectionState loading={cards.isLoading} error={cards.isError} hasData={Boolean(cards.data?.length)}
              onRetry={() => { void cards.refetch(); }}>
              <HomeCardsCarousel cards={cards.data ?? []} signedIn={isClient} packagesEmpty={directory.packagesEmpty} onOpenServices={() => openSearch('service')} />
            </HomeSectionState>

            <Animated.View entering={reduceMotion ? undefined : primaryEntry}>
              {isClient ? <HomeNewAppointmentTile onPress={startBooking} />
                : <HomeFeatureRow><GuestHomeTile onBook={startBooking} /></HomeFeatureRow>}
            </Animated.View>
            {isClient && !loading && !nextBooking && !homeQuery.isError && !directory.therapists.isError
              ? <RepeatVisit people={directory.therapists.data ?? []} /> : null}
            {directory.showPrograms || directory.showAssessments ? (
              <Animated.View entering={reduceMotion ? undefined : shortcutsEntry}>
                <HomeShortcuts
                  onPrograms={directory.showPrograms ? () => router.push(directoryHref('PROGRAMS', isClient)) : undefined}
                  onAssessments={directory.showAssessments ? () => openSearch('assessment') : undefined}
                />
              </Animated.View>
            ) : null}
            {isClient ? <PackageBalanceCard /> : null}
            <HomeDiscoveryRows clinics={directory.clinics} people={directory.therapists.data ?? []} signedIn={isClient} />
          </>
        ) : (
          <HomeDirectory directory={directory} signedIn={isClient} searchMode={searchMode} closeSearch={closeSearch} />
        )}
      </ScrollView>
    </AquaBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: sawaaSpacing.lg, gap: sawaaSpacing.bento },
});
