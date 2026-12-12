import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text } from 'react-native';
import { Video } from 'lucide-react-native';

import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import { getGlassRecipe, getSawaaRoles } from '@/theme/sawaa/tokens';
import { useTheme } from '@/theme/useTheme';
import { getFontName } from '@/theme/fonts';
import { useTranslation } from 'react-i18next';
import { videoJoinWindow } from '@/lib/video-join-window';
import { FEATURE_FLAGS } from '@/constants/feature-flags';

interface Props {
  /** Client uses join URL; employee uses start URL (host link). */
  url: string | null;
  scheduledAt: string;
  durationMins: number;
  status: 'PENDING' | 'CREATED' | 'FAILED' | 'CANCELLED' | null;
  isRTL: boolean;
  /** "join" for client, "start" for employee (host) */
  variant: 'join' | 'start';
  /** Stretch to the container width (stacked layouts) instead of flexing inside a row. */
  fullWidth?: boolean;
  /** Rendered on the deep-teal feature tile: the unavailable state uses the on-feature glass. */
  onFeature?: boolean;
}

export function JoinVideoCallButton({
  url,
  scheduledAt,
  durationMins,
  status,
  isRTL,
  variant,
  fullWidth = false,
  onFeature = false,
}: Props) {
  const { theme, scheme } = useTheme();
  const action = getSawaaRoles(scheme).action;
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!FEATURE_FLAGS.videoCalls || status !== 'CREATED' || !url) return;
    const current = Date.now();
    const window = videoJoinWindow(scheduledAt, durationMins, current);
    if (!window || current > window.endsAt) return;
    const next = current < window.opensAt ? Math.min(current + 60_000, window.opensAt) : window.endsAt + 1;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(1, next - current));
    return () => clearTimeout(timer);
  }, [now, scheduledAt, durationMins, status, url]);
  // Hooks must run unconditionally — feature-flag gating happens after.
  const f600 = getFontName(isRTL ? 'ar' : 'en', '600');
  const f700 = getFontName(isRTL ? 'ar' : 'en', '700');

  const { withinWindow, label } = (() => {
    if (status === 'FAILED') {
      return { withinWindow: false, label: t('videoCall.meetingUnavailable') };
    }
    if (status !== 'CREATED' || !url) {
      return { withinWindow: false, label: t('videoCall.meetingNotReady') };
    }
    const current = Date.now();
    const window = videoJoinWindow(scheduledAt, durationMins, current);
    if (!window) return { withinWindow: false, label: t('videoCall.meetingUnavailable') };
    if (current < window.opensAt) {
      return { withinWindow: false, label: t('videoCall.opensIn', { minutes: window.minutesUntilOpen }) };
    }
    if (current > window.endsAt) {
      return { withinWindow: false, label: t('videoCall.sessionEnded') };
    }
    return {
      withinWindow: true,
      label: variant === 'start'
        ? t('doctor.startMeeting')
        : t('videoCall.joinSession'),
    };
  })();

  if (!FEATURE_FLAGS.videoCalls) return null;

  const onPress = () => {
    if (!withinWindow || !url || !videoJoinWindow(scheduledAt, durationMins, Date.now())?.withinWindow) return;
    Linking.openURL(url).catch(() => undefined);
  };

  const recipe = withinWindow ? 'tinted' : onFeature ? 'onFeature' : 'disabled';
  const foreground = withinWindow ? action.foreground : onFeature ? getGlassRecipe(recipe, scheme).foreground : theme.colors.textMuted;

  return (
    <GlassSurface
      recipe={recipe}
      radius={BUTTON_HEIGHT / 2}
      onPress={onPress}
      disabled={!withinWindow}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !withinWindow }}
      style={[fullWidth ? styles.btnFull : styles.btn, styles.content]}
    >
      <Video size={18} color={foreground} strokeWidth={1.75} />
      <Text style={[styles.text, { color: foreground, fontFamily: withinWindow ? f700 : f600, fontWeight: withinWindow ? undefined : '600' }]}>
        {label}
      </Text>
    </GlassSurface>
  );
}

const BUTTON_HEIGHT = 56;

const styles = StyleSheet.create({
  btn: { flex: 1.4 },
  btnFull: { alignSelf: 'stretch' },
  content: { height: BUTTON_HEIGHT, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  text: { fontSize: 15 },
});
