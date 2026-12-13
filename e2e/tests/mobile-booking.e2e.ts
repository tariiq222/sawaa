import { test } from '@e2e-dev/mobile';
import { credentials, expect } from 'e2e';
import { fixture, verifyBooking } from '../local/verify.mjs';

test('SW-M01 native client signs in and books pay at center', {
  tags: ['mobile', 'booking'], platforms: ['ios'], requires: ['device'],
}, async ({ app, device, screen }) => {
  const f = fixture();
  await device.installApp(undefined, { reinstall: true });
  await app.open();
  const openPrompt = screen.getByRole('button', 'Open', { exact: true });
  if (await openPrompt.count()) await openPrompt.tap();
  // Build 62 exposes sign-in through the guest account, then email entry.
  await expect(screen.getByTestId('home-account')).toBeVisible({ timeout: 30_000 });
  await screen.getByTestId('home-account').tap();
  await screen.getByRole('button', 'الدخول أو إنشاء حساب', { exact: true }).tap();
  await screen.getByLabel('الدخول بالبريد الإلكتروني', { exact: true }).tap();
  const identifier = screen.getByRole('textbox', 'البريد الإلكتروني', { exact: true });
  const client = credentials.user('mobile');
  await identifier.fill(client.username);
  await device.dismissKeyboard();
  await screen.getByRole('textbox', 'كلمة المرور', { exact: true }).fill(client.password);
  await device.dismissKeyboard();
  await screen.getByRole('button', 'سجّل دخولك').tap();
  const signedInProfile = screen.getByLabel(/بياناتي الشخصية/);
  // iOS may offer to save the synthetic password after successful login.
  await expect.poll(async () => (await screen.getByRole('button', 'Not Now', { exact: true }).count())
    || (await signedInProfile.count()), { timeout: 30_000 }).toBeGreaterThan(0);
  const savePrompt = screen.getByRole('button', 'Not Now', { exact: true });
  if (await savePrompt.count()) await savePrompt.tap();
  await expect(signedInProfile).toBeVisible({ timeout: 30_000 });
  await screen.getByLabel('زر العودة', { exact: true }).tap();
  await screen.getByTestId(`home-clinic-${f.clinicId}`).tap();
  // The only service and practitioner are selected automatically.
  await expect(screen.getByTestId('appointment-practitioner')).toBeVisible();
  await expect(screen.getByText('جلسة اختبار أسرية', { exact: true })).toBeVisible();
  const date = new Date(f.appointments.mobile);
  const dateLabel = new Intl.DateTimeFormat('ar-SA', { timeZone: 'Asia/Riyadh', calendar: 'gregory', dateStyle: 'full' }).format(date);
  // The retained Debug artifact's native Intl may render the default Hijri
  // calendar despite the current JS calendar option. Both labels bind the
  // same exact date; the DB assertion below always checks its ISO timestamp.
  const nativeDateLabel = new Intl.DateTimeFormat('ar-SA', { timeZone: 'Asia/Riyadh', calendar: 'islamic-umalqura', dateStyle: 'full' }).format(date);
  const datePattern = new RegExp(`^(?:${[dateLabel, nativeDateLabel].map(label =>
    label.replaceAll('،', ' ').trim().split(/\s+/).join('[\\s،]+')).join('|')})$`);
  await screen.getByLabel(datePattern).tap();
  const time = new Intl.DateTimeFormat('ar-SA', {
    timeZone: 'Asia/Riyadh', calendar: 'gregory', hour: 'numeric', minute: '2-digit',
  }).format(date);
  // A complete, single in-person quote leads straight to the confirmation.
  const slot = new RegExp('^' + time.trim().split(/\s+/).join('\\s+') + '[,،]\\s*موعد عيادة');
  await screen.getByRole('button', slot).tap();
  const confirmAtCenter = screen.getByRole('button', 'تأكيد الموعد والدفع في المركز', { exact: true });
  await screen.scrollUntilVisible(confirmAtCenter);
  await confirmAtCenter.tap();
  await expect.poll(() => verifyBooking('mobile'), { timeout: 30_000 }).toMatchObject({ status: 'CONFIRMED' });
  await expect(screen.getByText('تم تأكيد موعدك', { exact: true })).toBeVisible({ timeout: 30_000 });
});
