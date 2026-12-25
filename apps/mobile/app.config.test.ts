import { spawnSync } from 'node:child_process';
import path from 'node:path';

const mobileRoot = path.resolve(__dirname);
const expoCli = path.join(mobileRoot, 'node_modules/.bin/expo');

function resolveExpoConfig(overrides: NodeJS.ProcessEnv, json = true, introspect = false) {
  // Keep local dotenv files from supplying values deliberately absent in a test.
  const env: NodeJS.ProcessEnv = { ...process.env, ...overrides, EXPO_NO_DOTENV: '1' };
  if (overrides.EXPO_PUBLIC_RELEASE_ENVIRONMENT === undefined) delete env.EXPO_PUBLIC_RELEASE_ENVIRONMENT;
  if (overrides.EXPO_PUBLIC_API_URL === undefined) {
    delete env.EXPO_PUBLIC_API_URL;
  }

  const args = [expoCli, 'config'];
  if (json) args.push('--json');
  if (introspect) args.push('--type', 'introspect');
  return spawnSync('/bin/sh', args, {
    cwd: mobileRoot,
    env,
    encoding: 'utf8',
  });
}

describe('Expo app config resolution', () => {
  it('fails before config output when a production API URL is missing', () => {
    const result = resolveExpoConfig({
      EAS_BUILD_PROFILE: 'production',
      NODE_ENV: 'production',
    }, false);

    expect(result.status).not.toBe(0);
    expect(`${result.stdout}\n${result.stderr}`).toContain(
      'EXPO_PUBLIC_API_URL is required for production builds',
    );
  });

  it('loads the production config with its fixed public API URL', () => {
    const result = resolveExpoConfig({
      EAS_BUILD_PROFILE: 'production',
      NODE_ENV: 'production',
      EXPO_PUBLIC_API_URL: 'https://api.sawaa.sa/api/v1',
    });

    expect(result.status).toBe(0);
    const config = JSON.parse(result.stdout) as { slug?: string };
    expect(config.slug).toBe('sawa');
  });
});


describe('Apple Pay build entitlement', () => {
  const env = { NODE_ENV: 'development', EAS_BUILD_PROFILE: 'development', EXPO_PUBLIC_API_URL: 'https://example.com/api/v1' };
  it('omits the entitlement when merchant id is missing', () => {
    const result = resolveExpoConfig({ ...env, EXPO_PUBLIC_APPLE_PAY_MERCHANT_ID: '' });
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).ios.entitlements?.['com.apple.developer.in-app-payments']).toBeUndefined();
  });
  it('binds runtime capability to the built merchant entitlement', () => {
    const result = resolveExpoConfig({ ...env, EXPO_PUBLIC_APPLE_PAY_MERCHANT_ID: 'merchant.sa.sawa.app' });
    expect(result.status).toBe(0);
    const config = JSON.parse(result.stdout);
    expect(config.extra.applePayMerchantId).toBe('merchant.sa.sawa.app');
    expect(config.ios.entitlements['com.apple.developer.in-app-payments']).toEqual(['merchant.sa.sawa.app']);
  });
  it.each(['invalid/id', ' ', 'merchant.sa..sawa'])('rejects malformed merchant id %p before a native build', (merchantId) => {
    expect(resolveExpoConfig({ ...env, EXPO_PUBLIC_APPLE_PAY_MERCHANT_ID: merchantId }, false).status).not.toBe(0);
  });
});


describe('Release environment and build profile agreement', () => {
  it.each([
    ['production', 'staging', 'https://staging.sawaa.sa/api/v1'],
    ['staging', 'production', 'https://api.sawaa.sa/api/v1'],
    ['production', 'unknown', 'https://api.sawaa.sa/api/v1'],
  ])('rejects profile %s with public release environment %s before prebuild', (profile, releaseEnvironment, apiUrl) => {
    const result = resolveExpoConfig({
      EAS_BUILD_PROFILE: profile, EXPO_PUBLIC_RELEASE_ENVIRONMENT: releaseEnvironment,
      EXPO_PUBLIC_API_URL: apiUrl, NODE_ENV: 'production',
    }, false);
    expect(result.status).not.toBe(0);
    expect(`${result.stdout}\n${result.stderr}`).toMatch(/release environment|build profile/i);
  });
});

describe('Native image picker permissions', () => {
  it('explains both photo uses in Arabic and English without unused permissions', () => {
    const result = resolveExpoConfig({
      EAS_BUILD_PROFILE: 'staging',
      EXPO_PUBLIC_RELEASE_ENVIRONMENT: 'staging',
      EXPO_PUBLIC_API_URL: 'https://staging.sawaa.sa/api/v1',
      NODE_ENV: 'production',
    }, true, true);
    expect(result.status).toBe(0);
    const config = JSON.parse(result.stdout);
    const info = config._internal.modResults.ios.infoPlist;
    expect(info.NSFaceIDUsageDescription).toBeUndefined();
    expect(info.NSCameraUsageDescription).toBeUndefined();
    expect(info.NSMicrophoneUsageDescription).toBeUndefined();
    const manifest = config._internal.modResults.android.manifest.manifest;
    for (const permission of ['CAMERA', 'RECORD_AUDIO']) {
      expect(manifest['uses-permission']).toContainEqual(expect.objectContaining({
        $: expect.objectContaining({ 'android:name': `android.permission.${permission}`, 'tools:node': 'remove' }),
      }));
    }
    const ar = config.locales.ar.ios.NSPhotoLibraryUsageDescription;
    const en = config.locales.en.ios.NSPhotoLibraryUsageDescription;
    expect(ar).toMatch(/إيصال التحويل البنكي.*صورة.*الممارس/);
    expect(en).toMatch(/bank transfer receipt.*practitioner profile photo/);
    expect(info.NSPhotoLibraryUsageDescription).toBe(ar);
  });
});
