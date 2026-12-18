#!/usr/bin/env python3
"""Verifies that a PulseWave iOS build runs in BUNDLED native mode (no website redirect) and that its native wiring is in place.

Usage:  python3 scripts/verify-ios-mode.py [APP_DIR]
  APP_DIR = ios/App/App   (the Xcode source project, after `cap sync` + patch-ios.py)
        or build/PulseWave.xcarchive/Products/Applications/App.app   (the archived app that gets packaged)
Both layouts contain capacitor.config.json, Info.plist and public/index.html.

Exit code 1 if any hard check fails. Prints a clear PASS/FAIL line per check, writes build/ios-mode-report.txt,
and appends a summary to the GitHub Actions step summary when running in CI.
Set PULSEWAVE_ALLOW_LIVE=1 only if you deliberately want a build that loads a website."""
import json, os, plistlib, sys
from pathlib import Path

APP_ID = 'com.pulsewave.music'
REVERSED_CLIENT_ID = 'com.googleusercontent.apps.830641214850-gt4ad1lv4s75vvcu6dg6j0lckgpdfqbo'
IOS_CLIENT_PREFIX = '830641214850-gt4ad1lv4s75vvcu6dg6j0lckgpdfqbo'
LIVE_HOST = 'pulsewavep.netlify.app'

root = Path(sys.argv[1] if len(sys.argv) > 1 else 'ios/App/App')
lines, failures, warnings = [], [], []

def line(tag, msg):
    lines.append(f'[{tag}] {msg}'); print(f'[{tag}] {msg}', flush=True)

def check(ok, msg, hard=True):
    if ok: line('PASS', msg)
    elif hard: failures.append(msg); line('FAIL', msg)
    else: warnings.append(msg); line('WARN', msg)

print(f'== PulseWave iOS mode check: {root} ==')
check(root.is_dir(), f'app folder exists: {root}')

# 1. Config: bundled, not live
cfg_path = root / 'capacitor.config.json'
cfg = json.loads(cfg_path.read_text()) if cfg_path.exists() else {}
check(cfg_path.exists(), 'capacitor.config.json is bundled in the app', hard=False)
check(cfg.get('appId') == APP_ID, f'appId is {APP_ID}')
server = cfg.get('server', {}) or {}
live_url = server.get('url')
if live_url and os.environ.get('PULSEWAVE_ALLOW_LIVE') != '1':
    check(False, f'NO live server URL allowed (found {live_url}); the app would load a website instead of its bundled files')
elif live_url:
    check(False, f'live server URL {live_url} present but allowed by PULSEWAVE_ALLOW_LIVE=1', hard=False)
else:
    check(True, 'no server.url in config -> app loads the BUNDLED files (no Safari / Netlify redirect)')
check(server.get('iosScheme', 'capacitor') in ('https', 'capacitor'), f'server.iosScheme = {server.get("iosScheme", "capacitor (default)")}')
check((cfg.get('ios', {}) or {}).get('contentInset') == 'never', 'ios.contentInset = never (full-bleed layout)')

# 2. Bundled web app present
index = root / 'public' / 'index.html'
check(index.exists(), 'public/index.html present (bundled web app)')
html = index.read_text(errors='ignore') if index.exists() else ''
check('id="root"' in html, 'index.html mounts the React root', hard=False)
assets = sorted((root / 'public' / 'assets').glob('*.js')) if (root / 'public' / 'assets').is_dir() else []
check(len(assets) > 0, f'bundled JavaScript present ({len(assets)} file(s) in public/assets)')
bundle_text = html + ''.join(p.read_text(errors='ignore') for p in assets)
check(LIVE_HOST not in bundle_text, f'no reference to {LIVE_HOST} in the bundled app', hard=False)
check(IOS_CLIENT_PREFIX in bundle_text, 'iOS Google OAuth client ID is compiled into the bundle', hard=False)
check('googleapis.com/youtube/v3' in bundle_text, 'YouTube Data API endpoint is compiled into the bundle', hard=False)

# 3. Native plist wiring
plist_path = root / 'Info.plist'
if plist_path.exists():
    d = plistlib.loads(plist_path.read_bytes())
    schemes = [s for t in d.get('CFBundleURLTypes', []) for s in t.get('CFBundleURLSchemes', [])]
    check(REVERSED_CLIENT_ID in schemes, 'Info.plist registers the Google sign-in URL scheme')
    check('audio' in d.get('UIBackgroundModes', []), 'Info.plist UIBackgroundModes includes audio (background playback)', hard=False)
    check(d.get('UIUserInterfaceStyle') == 'Dark', 'Info.plist UIUserInterfaceStyle = Dark', hard=False)
else:
    check(False, 'Info.plist found')

verdict = 'BUNDLED NATIVE MODE VERIFIED' if not failures else 'BUNDLED NATIVE MODE NOT VERIFIED'
print(f'== {verdict} ({len(failures)} failure(s), {len(warnings)} warning(s)) ==')
report = Path('build/ios-mode-report.txt'); report.parent.mkdir(parents=True, exist_ok=True)
with report.open('a') as f: f.write('\n'.join(lines) + f'\n== {verdict} ==\n\n')
summary = os.environ.get('GITHUB_STEP_SUMMARY')
if summary:
    with open(summary, 'a') as f:
        f.write(f'### iOS mode check: {root}\n**{verdict}**\n\n' + '\n'.join(f'- {l}' for l in lines) + '\n\n')
sys.exit(1 if failures else 0)
