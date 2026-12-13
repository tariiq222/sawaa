import React from 'react';
import { Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Bell, CircleUserRound } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import { IconButton } from '@/components/ui/IconButton';
import { useDir } from '@/hooks/useDir';
import { useUnreadCount } from '@/hooks/useUnreadCount';
import { getFontName } from '@/theme/fonts';
import { sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

interface HomeTopBarProps {
  f600: string;
  isClient?: boolean;
  avatarUrl?: string | null;
  /** Client only: optional short date line above the greeting. */
  dateLabel?: string;
  /** Client only: greeting line, e.g. "مساء الخير، أمل". */
  greeting?: string;
}

const LOGO = 36;
const BAR_HEIGHT = 44;

function NotificationButton() {
  const router = useRouter();
  const { t } = useTranslation();
  const { count } = useUnreadCount();
  return (
    <IconButton
      live
      badge={count > 0}
      icon={(color) => <Bell size={22} color={color} strokeWidth={1.75} />}
      accessibilityLabel={t('nav.notifications')}
      onPress={() => router.push('/(client)/notifications')}
    />
  );
}

export function HomeTopBar({ f600, isClient = true, avatarUrl, dateLabel, greeting }: HomeTopBarProps) {
  const colors = useSawaaColors();
  const router = useRouter();
  const dir = useDir();
  const { t } = useTranslation();
  const f700 = getFontName(dir.locale, '700');
  const { fontScale } = useWindowDimensions();
  const logo = <Image source={require('@/assets/sawa/logo.png')} resizeMode="contain" accessible={false} style={[styles.logo, { tintColor: colors.ink[900] }]} />;

  const account = (
    <IconButton accessibilityLabel={t('tabs.profile')} testID="home-account"
      icon={color => avatarUrl
        ? <Image source={{ uri: avatarUrl }} style={styles.avatar} />
        : <CircleUserRound size={23} color={color} strokeWidth={1.75} />}
      onPress={() => router.push('/(client)/account')} />
  );

  if (isClient) {
    return (
      <View style={[styles.bar, { flexDirection: dir.row }]}>
        {logo}
        <View style={styles.title}>
          {dateLabel ? (
            <Text style={[styles.date, { fontFamily: f600, color: colors.ink[500], textAlign: dir.textAlign }]}>{dateLabel}</Text>
          ) : null}
          <Text accessibilityRole="header" numberOfLines={2}
            style={[styles.greeting, { fontFamily: f700, color: colors.ink[900], textAlign: dir.textAlign, writingDirection: dir.writingDirection }]}>{greeting}</Text>
        </View>
        <NotificationButton />
        {account}
      </View>
    );
  }

  return (
    <View style={[styles.bar, { flexDirection: dir.row }]}>
      {logo}
      <View style={styles.title}>
        <Text accessibilityRole="header" numberOfLines={2}
          style={[styles.brandName, { fontFamily: f700, color: colors.ink[900], textAlign: dir.textAlign, writingDirection: dir.writingDirection }]}>{t('home.brandTitle')}</Text>
      </View>
      <GlassSurface recipe="frost" live radius={sawaaRadius.pill} testID="home-account"
        accessibilityRole="button" accessibilityLabel={t('tabs.profile')}
        accessibilityHint={t('guest.signInOrRegister')} onPress={() => router.push('/guest-account')}
        style={[styles.account, { flexDirection: dir.row, width: Math.ceil(52 + 48 * fontScale) }]}>
        <CircleUserRound size={21} color={colors.teal[700]} strokeWidth={1.75} />
        <Text style={{ color: colors.teal[700], fontFamily: f600, flexShrink: 1 }}>{t('tabs.profile')}</Text>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { alignItems: 'center', gap: sawaaSpacing.bento, minHeight: BAR_HEIGHT },
  account: { minHeight: 44, maxWidth: '44%', paddingHorizontal: sawaaSpacing.md, gap: 6, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 38, height: 38, borderRadius: 19 },
  logo: { width: LOGO, height: LOGO },
  title: { flex: 1, minWidth: 0 },
  date: { fontSize: sawaaType.caption.fontSize, lineHeight: sawaaType.caption.lineHeight },
  greeting: { fontSize: sawaaType.screenTitle.fontSize, lineHeight: sawaaType.screenTitle.lineHeight },
  brandName: { fontSize: 17, lineHeight: sawaaType.subheading.lineHeight },
});
