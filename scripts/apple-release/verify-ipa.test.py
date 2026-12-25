import importlib.util
from pathlib import Path
import unittest
import tempfile
import plistlib
import json
import sys
import datetime

class IdentityTests(unittest.TestCase):
    def module(self):
        spec = importlib.util.spec_from_file_location('verify_ipa', Path(__file__).with_name('verify-ipa.py'))
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        return mod

    def fixture(self):
        ent = {'application-identifier': '569M49FYA6.sa.sawa.app', 'com.apple.developer.team-identifier': '569M49FYA6', 'get-task-allow': False, 'aps-environment': 'production', 'com.apple.developer.in-app-payments': ['merchant.sa.sawa.app']}
        info = {'CFBundleIdentifier': 'sa.sawa.app', 'CFBundleVersion': '36', 'CFBundleShortVersionString': '1.0.0', 'ITSAppUsesNonExemptEncryption': False}
        profile = {'TeamIdentifier': ['569M49FYA6'], 'Entitlements': ent.copy(), 'ExpirationDate': datetime.datetime(2030, 1, 1), 'DeveloperCertificates': [b'certificate'], 'UUID': 'profile-current'}
        return info, ent, profile

    def test_wrong_identity_or_development_signing_is_rejected(self):
        mod = self.module()
        info, ent, profile = self.fixture()
        mod.verify_identity(info, ent, profile, '1.0.0', '36')
        for key, value in [('get-task-allow', True), ('aps-environment', 'development'), ('com.apple.developer.in-app-payments', []), ('application-identifier', 'OTHER.sa.sawa.app')]:
            bad = ent.copy(); bad[key] = value
            with self.assertRaises(ValueError): mod.verify_identity(info, bad, profile, '1.0.0', '36')
        with self.assertRaises(ValueError): mod.verify_identity(info, ent, profile, '1.0.0', '37')
        profile['ExpirationDate'] = datetime.datetime(2020, 1, 1)
        with self.assertRaises(ValueError): mod.verify_identity(info, ent, profile, '1.0.0', '36')

    def test_one_native_payment_view_registration_required(self):
        mod = self.module()
        source = "const view = requireNativeComponent('PKPaymentButton', null);"
        mod.verify_payment_registration([source, '// PKPaymentButton documentation'])
        for contents in [[], [source, source], [source + source]]:
            with self.assertRaises(ValueError): mod.verify_payment_registration(contents)

    def test_photo_purpose_matches_both_packaged_localizations(self):
        mod = self.module()
        key = 'NSPhotoLibraryUsageDescription'
        locales = Path(__file__).resolve().parents[2] / 'apps/mobile/i18n'
        with tempfile.TemporaryDirectory() as tmp:
            app = Path(tmp)
            for lang in ('ar', 'en'):
                strings = app / (lang + '.lproj') / 'InfoPlist.strings'
                strings.parent.mkdir()
                values = json.loads((locales / f'permissions.{lang}.json').read_text())['ios']
                strings.write_bytes(plistlib.dumps(values, fmt=plistlib.FMT_BINARY))
            info = json.loads((locales / 'permissions.ar.json').read_text())['ios']
            mod.verify_permissions(app, info)
            if sys.platform == 'darwin':
                # Also verify the uncompiled format emitted by Expo before Xcode packaging.
                strings.write_text(f'{key} = "{values[key]}";')
                mod.verify_permissions(app, info)
            for unexpected in ('NSCameraUsageDescription', 'NSMicrophoneUsageDescription', 'NSFaceIDUsageDescription', key):
                with self.assertRaises(ValueError):
                    mod.verify_permissions(app, {**info, unexpected: 'Generic message'})
            strings.write_bytes(plistlib.dumps(info))
            with self.assertRaises(ValueError):
                mod.verify_permissions(app, info)
            strings.unlink()
            with self.assertRaises(ValueError):
                mod.verify_permissions(app, info)

    def test_runtime_bundle_rejects_swapped_or_missing_api(self):
        mod = self.module()
        mod.verify_api(b'config:https://staging.sawaa.sa/api/v1', 'staging')
        for payload in [b'https://api.sawaa.sa/api/v1', b'no configured URL', b'https://staging.sawaa.sa/api/v1 https://api.sawaa.sa/api/v1']:
            with self.assertRaises(ValueError): mod.verify_api(payload, 'staging')

if __name__ == '__main__': unittest.main()
