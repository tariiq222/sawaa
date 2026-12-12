import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Bell, LogIn } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { IconButton } from '@/components/ui/IconButton';
import { useDir } from '@/hooks/useDir';
import { useUnreadCount } from '@/hooks/useUnreadCount';
import { getFontName } from '@/theme/fonts';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

interface HomeTopBarProps {
  f600: string;
  isClient?: boolean;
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

/**
 * Home header: logo, title and one glass icon button. Clients see the greeting with the
 * notification bell (a dot marks unread items); guests see the centre name with a sign-in button.
 * Search lives in the Explore tab.
 */
export function HomeTopBar({ f600, isClient = true, dateLabel, greeting }: HomeTopBarProps) {
  const colors = useSawaaColors();
  const router = useRouter();
  const dir = useDir();
  const { t } = useTranslation();
  const f700 = getFontName(dir.locale, '700');
  const logo = <Image source={require('@/assets/sawa/logo.png')} resizeMode="contain" accessible={false} style={styles.logo} />;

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
      <IconButton
        live
        icon={(color) => <LogIn size={22} color={color} strokeWidth={1.75} />}
        accessibilityLabel={t('auth.login')}
        onPress={() => router.push('/(auth)/login')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { alignItems: 'center', gap: sawaaSpacing.bento, minHeight: BAR_HEIGHT },
  logo: { width: LOGO, height: LOGO },
  title: { flex: 1, minWidth: 0 },
  date: { fontSize: sawaaType.caption.fontSize, lineHeight: sawaaType.caption.lineHeight },
  greeting: { fontSize: sawaaType.screenTitle.fontSize, lineHeight: sawaaType.screenTitle.lineHeight },
  brandName: { fontSize: sawaaType.subheading.fontSize, lineHeight: sawaaType.subheading.lineHeight },
});
