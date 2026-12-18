#!/usr/bin/env python3
"""Run after `npx cap add android` / `npx cap sync android`. Idempotent. Wires the native pieces PulseWave needs on Android:
  1. Java sources  -> PulseWavePlaybackPlugin (JS bridge), PulseWavePlaybackService (foreground media service + MediaSession + notification),
                      MainActivity (registers the plugin; keeps the web view running while playback continues in the background)
  2. AndroidManifest.xml -> FOREGROUND_SERVICE, FOREGROUND_SERVICE_MEDIA_PLAYBACK, WAKE_LOCK, POST_NOTIFICATIONS, the service
                      (foregroundServiceType="mediaPlayback") and the media-button receiver
  3. app/build.gradle -> androidx.media dependency, optional release signing from android/keystore.properties (written by CI)
No Google sign-in / OAuth is wired on Android (no client ID or SHA-1 needed). Google sign-in stays on iOS and the web."""
import re, sys
from pathlib import Path

EXPECTED_PACKAGE = 'com.pulsewave.app'
ANDROID = Path('android')
APP = ANDROID / 'app'
TEMPLATES = Path('native/android')

gradle = APP / 'build.gradle'
if not gradle.exists(): sys.exit('android/app/build.gradle not found - run `npx cap add android` first')
g = gradle.read_text()
m = re.search(r'applicationId\s+"([^"]+)"', g)
pkg = m.group(1) if m else ''
if pkg != EXPECTED_PACKAGE:
    sys.exit(f'applicationId is "{pkg}", expected {EXPECTED_PACKAGE}. Set CAP_APP_ID={EXPECTED_PACKAGE} before cap add/sync.')
print('Package:', pkg)

# 1. Java sources
java_dir = APP / 'src/main/java' / pkg.replace('.', '/')
java_dir.mkdir(parents=True, exist_ok=True)
for tpl in sorted(TEMPLATES.glob('*.java.tpl')):
    out = java_dir / tpl.name.removesuffix('.tpl')
    out.write_text(tpl.read_text().replace('__PACKAGE__', pkg))
    print('wrote', out)

# 2. AndroidManifest.xml
manifest = APP / 'src/main/AndroidManifest.xml'
s = manifest.read_text()
perms = {
    'android.permission.FOREGROUND_SERVICE': '<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />',
    'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK': '<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />',
    'android.permission.WAKE_LOCK': '<uses-permission android:name="android.permission.WAKE_LOCK" />',
    'android.permission.POST_NOTIFICATIONS': '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
}
add_perms = '\n'.join(v for k, v in perms.items() if k not in s)
if add_perms:
    s = s.replace('<application', add_perms + '\n    <application', 1); print('manifest: permissions added')
else: print('manifest: permissions already present')
if 'PulseWavePlaybackService' not in s:
    block = ('        <!-- PulseWave: background / lock-screen playback -->\n'
             f'        <service android:name="{pkg}.PulseWavePlaybackService" android:exported="false" android:foregroundServiceType="mediaPlayback" />\n'
             '        <receiver android:name="androidx.media.session.MediaButtonReceiver" android:exported="true">\n'
             '            <intent-filter><action android:name="android.intent.action.MEDIA_BUTTON" /></intent-filter>\n'
             '        </receiver>\n    ')
    s = s.replace('</application>', block + '</application>', 1); print('manifest: playback service + media button receiver added')
else: print('manifest: playback service already present')
manifest.write_text(s)

# 3. build.gradle
if 'androidx.media:media' not in g:
    g = re.sub(r'(dependencies\s*\{)', r"\1\n    implementation 'androidx.media:media:1.7.0'", g, count=1)
    print('gradle: androidx.media dependency added')
if '// PULSEWAVE:signing' not in g:
    prelude = ("// PULSEWAVE:signing - release signing is used only when CI writes android/keystore.properties\n"
               "def pwKeystoreFile = rootProject.file('keystore.properties')\n"
               "def pwKs = new Properties()\n"
               "if (pwKeystoreFile.exists()) { pwKs.load(new FileInputStream(pwKeystoreFile)) }\n\n")
    signing = ("    signingConfigs {\n        release {\n            if (pwKeystoreFile.exists()) {\n"
               "                storeFile file(pwKs['storeFile'])\n                storePassword pwKs['storePassword']\n"
               "                keyAlias pwKs['keyAlias']\n                keyPassword pwKs['keyPassword']\n            }\n        }\n    }\n")
    g = re.sub(r'^android\s*\{\n', lambda mm: prelude + mm.group(0) + signing, g, count=1, flags=re.M)
    g = re.sub(r'(buildTypes\s*\{\s*release\s*\{\n)', r"\1            if (pwKeystoreFile.exists()) { signingConfig signingConfigs.release }\n", g, count=1)
    print('gradle: release signing hook added')
gradle.write_text(g)
print('PATCH OK')
