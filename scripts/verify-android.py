#!/usr/bin/env python3
"""Verifies the PulseWave Android build.

  python3 scripts/verify-android.py source            # android/ project after cap sync + patch-android.py
  python3 scripts/verify-android.py apk APK_PATH      # the built APK

Hard failures exit 1. Writes build/android-check-report.txt and, in CI, the GitHub step summary."""
import os, re, sys, zipfile
from pathlib import Path

EXPECTED_PACKAGE = 'com.pulsewave.app'
PLUGIN = 'PulseWavePlaybackPlugin'
SERVICE = 'PulseWavePlaybackService'
lines, failures = [], []

def check(ok, msg, hard=True):
    tag = 'PASS' if ok else ('FAIL' if hard else 'WARN')
    lines.append(f'[{tag}] {msg}'); print(f'[{tag}] {msg}', flush=True)
    if not ok and hard: failures.append(msg)

def source(root: Path):
    app = root / 'app'
    g = (app / 'build.gradle').read_text() if (app / 'build.gradle').exists() else ''
    m = re.search(r'applicationId\s+"([^"]+)"', g)
    check(bool(m) and m.group(1) == EXPECTED_PACKAGE, f'applicationId is {EXPECTED_PACKAGE} (found {m.group(1) if m else "none"})')
    check('androidx.media:media' in g, 'androidx.media dependency present in app/build.gradle')
    pkg_dir = app / 'src/main/java' / EXPECTED_PACKAGE.replace('.', '/')
    for n in (PLUGIN, SERVICE, 'MainActivity'):
        check((pkg_dir / f'{n}.java').exists(), f'{n}.java installed in {pkg_dir}')
    main = (pkg_dir / 'MainActivity.java').read_text() if (pkg_dir / 'MainActivity.java').exists() else ''
    check(f'registerPlugin({PLUGIN}.class)' in main, 'MainActivity registers the native playback plugin')
    man = (app / 'src/main/AndroidManifest.xml').read_text() if (app / 'src/main/AndroidManifest.xml').exists() else ''
    for perm in ('FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_MEDIA_PLAYBACK', 'WAKE_LOCK', 'POST_NOTIFICATIONS'):
        check(f'android.permission.{perm}"' in man, f'manifest requests {perm}')
    check(re.search(rf'<service[^>]*{SERVICE}[^>]*foregroundServiceType="mediaPlayback"', man) is not None,
          'playback service declared with foregroundServiceType="mediaPlayback"')
    check('android.intent.action.MEDIA_BUTTON' in man, 'media-button receiver declared (headset / lock-screen keys)')
    strings = (app / 'src/main/res/values/strings.xml').read_text(errors='ignore').lower() if (app / 'src/main/res/values/strings.xml').exists() else ''
    check('google' not in man.lower() and 'google' not in strings, 'no Google sign-in / OAuth resources in the Android project', hard=False)
    index = app / 'src/main/assets/public/index.html'
    check(index.exists(), 'bundled web app present (app/src/main/assets/public/index.html)')

def apk(path: Path):
    check(path.exists(), f'APK exists: {path}')
    if not path.exists(): return
    z = zipfile.ZipFile(path)
    names = z.namelist()
    check('assets/public/index.html' in names, 'APK contains the bundled web app (assets/public/index.html)')
    check(any(n.startswith('assets/public/assets/') and n.endswith('.js') for n in names), 'APK contains the bundled JavaScript')
    dex = b''.join(z.read(n) for n in names if re.match(r'classes\d*\.dex$', n))
    check(f'{SERVICE}'.encode() in dex, 'APK contains the native playback service')
    check(f'{PLUGIN}'.encode() in dex, 'APK contains the native playback plugin')
    html = z.read('assets/public/index.html').decode('utf-8', 'ignore') if 'assets/public/index.html' in names else ''
    check('pulsewavep.netlify.app' not in html, 'no website redirect in the bundled index.html', hard=False)

mode = sys.argv[1] if len(sys.argv) > 1 else 'source'
print(f'== PulseWave Android check: {mode} ==')
if mode == 'source': source(Path('android'))
elif mode == 'apk': apk(Path(sys.argv[2]))
else: sys.exit('usage: verify-android.py source | apk APK_PATH')

verdict = 'ANDROID CHECK PASSED' if not failures else f'ANDROID CHECK FAILED ({len(failures)})'
print(f'== {verdict} ==')
report = Path('build/android-check-report.txt'); report.parent.mkdir(parents=True, exist_ok=True)
with report.open('a') as f: f.write(f'== {mode} ==\n' + '\n'.join(lines) + f'\n{verdict}\n\n')
if os.environ.get('GITHUB_STEP_SUMMARY'):
    with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as f:
        f.write(f'### Android check: {mode}\n**{verdict}**\n\n' + '\n'.join(f'- {l}' for l in lines) + '\n\n')
sys.exit(1 if failures else 0)
