import { useState, useCallback } from 'react';
import { View, Pressable, Alert, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';

import { AuthFormScaffold } from '@/components/features/auth/AuthFormScaffold';
import { ThemedText } from '@/theme/components/ThemedText';
import { AppButton } from '@/components/ui/AppButton';
import { sawaaSpacing } from '@/theme/sawaa/tokens';
import { useDir } from '@/hooks/useDir';
import { LabeledInput } from '@/components/ui/LabeledInput';
import { authService } from '@/services/auth';
import { authContinuationParams } from '@/features/booking/guest-booking-flow';

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { booking, redirect, identifier: initialIdentifier } = useLocalSearchParams<{ booking?: string; redirect?: string; identifier?: string }>();
  const dir = useDir();

  const [identifier, setIdentifier] = useState(initialIdentifier ?? '');
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  const validate = useCallback((): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const value = identifier.trim();
    if (!value || (value.includes('@') ? !emailRegex.test(value) : !/^(?:\+|00)?[\d ()-]{7,20}$/.test(value))) {
      setError(t('auth.login.identifierError'));
      return false;
    }
    return true;
  }, [identifier, t]);

  const handleSubmit = useCallback(async () => {
    if (!validate()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setLoading(true);
    try {
      await authService.requestPasswordResetOtp(identifier.trim());
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push({
        pathname: '/(auth)/reset-password',
        params: { identifier: identifier.trim(), ...authContinuationParams(booking, redirect) },
      });
    } catch (failure) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const status = (failure as { response?: { status?: number } } | null)?.response?.status;
      const deliveryError = identifier.includes('@') ? 'auth.emailEntry.deliveryUnavailable' : 'auth.phoneEntry.deliveryUnavailable';
      Alert.alert(t('common.error'), t(status === 503 ? deliveryError : 'auth.error.generic'));
    } finally {
      setLoading(false);
    }
  }, [identifier, validate, router, t, booking, redirect]);

  return <AuthFormScaffold title={t('auth.forgotPassword.title')} onBack={() => router.back()}>
    <ThemedText variant="body">{t('auth.forgotPassword.subtitle')}</ThemedText>
    <View style={styles.formInner}>
        <LabeledInput
          label={t('auth.login.identifier')}
          value={identifier}
          onChangeText={(v) => {
            setIdentifier(v);
            if (error) setError(undefined);
          }}
          placeholder={t('auth.login.identifierPlaceholder')}
          error={error}
          keyboardType="default" inputStyle={{ textAlign: 'left', writingDirection: 'ltr' }}
          autoCapitalize="none"
          dir={dir}
        />

        <AppButton
          label={t('auth.forgotPassword.submit')} loading={loading}
          onPress={handleSubmit}
          disabled={loading}
          style={{ marginTop: 8 }}
        />

        <View style={[styles.loginRow, { flexDirection: dir.row }]}>
          <ThemedText variant="body">{t('auth.rememberPassword')}</ThemedText>
          <Pressable accessibilityRole="button" accessibilityLabel={t('auth.loginNow')} style={styles.loginLink}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.back();
            }}
          >
            <ThemedText variant="body">{t('auth.loginNow')}</ThemedText>
          </Pressable>
        </View>
    </View>
  </AuthFormScaffold>;
}

const styles = StyleSheet.create({
  formInner: { gap: sawaaSpacing.lg },
  loginRow: { alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: sawaaSpacing.xs, marginTop: sawaaSpacing.sm },
  loginLink: { minHeight: 44, justifyContent: 'center' },
});
