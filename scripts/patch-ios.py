#!/usr/bin/env python3
"""Run after `npx cap add ios` / `npx cap sync ios`. Idempotent. Patches the generated Xcode project:
  1. Info.plist  -> UIBackgroundModes=audio (background playback), dark UI style, display name, export-compliance flag
  2. Info.plist  -> Google sign-in URL scheme: the REVERSED iOS client ID (com.googleusercontent.apps.<id>), so Google can return to the app
  3. AppDelegate -> AVAudioSession .playback so audio keeps playing with the silent switch on and the screen locked
  4. AppIcon     -> PulseWave icon (resources/AppIcon-1024.png)
  5. Project     -> PRODUCT_BUNDLE_IDENTIFIER must be com.pulsewave.music (the iOS OAuth client is registered for it)

The iOS client ID comes from GOOGLE_IOS_CLIENT_ID (set by the workflow) or the built-in default; src/lib/config.ts derives the same scheme."""
import os, plistlib, re, shutil, sys
from pathlib import Path

BUNDLE_ID = 'com.pulsewave.music'
GOOGLE_IOS_CLIENT_ID = (os.environ.get('GOOGLE_IOS_CLIENT_ID') or '').strip() or '830641214850-gt4ad1lv4s75vvcu6dg6j0lckgpdfqbo.apps.googleusercontent.com'
if not GOOGLE_IOS_CLIENT_ID.endswith('.apps.googleusercontent.com'): sys.exit('GOOGLE_IOS_CLIENT_ID must end in .apps.googleusercontent.com')
REVERSED_CLIENT_ID = 'com.googleusercontent.apps.' + GOOGLE_IOS_CLIENT_ID.removesuffix('.apps.googleusercontent.com')
print('Google iOS client:', GOOGLE_IOS_CLIENT_ID, '| URL scheme:', REVERSED_CLIENT_ID)

app = Path('ios/App/App')
if not app.exists(): sys.exit('ios/App/App not found - run `npx cap add ios` first')

plist = app / 'Info.plist'
d = plistlib.loads(plist.read_bytes())
modes = set(d.get('UIBackgroundModes', [])); modes.add('audio'); d['UIBackgroundModes'] = sorted(modes)
d['UIUserInterfaceStyle'] = 'Dark'
d['CFBundleDisplayName'] = 'PulseWave'
d['ITSAppUsesNonExemptEncryption'] = False
url_types = d.get('CFBundleURLTypes', [])
if not any(REVERSED_CLIENT_ID in t.get('CFBundleURLSchemes', []) for t in url_types):
    url_types.append({'CFBundleURLName': 'google-sign-in', 'CFBundleTypeRole': 'Editor', 'CFBundleURLSchemes': [REVERSED_CLIENT_ID]})
    print('Info.plist: added Google sign-in URL scheme')
else:
    print('Info.plist: Google sign-in URL scheme already present')
d['CFBundleURLTypes'] = url_types
plist.write_bytes(plistlib.dumps(d))
print('Info.plist: UIBackgroundModes =', d['UIBackgroundModes'])

pbx = app.parent / 'App.xcodeproj' / 'project.pbxproj'
if pbx.exists():
    s = pbx.read_text()
    new = re.sub(r'PRODUCT_BUNDLE_IDENTIFIER = (?!' + re.escape(BUNDLE_ID) + r';)[^;]+;', f'PRODUCT_BUNDLE_IDENTIFIER = {BUNDLE_ID};', s)
    if new != s: pbx.write_text(new); print('Project: PRODUCT_BUNDLE_IDENTIFIER set to', BUNDLE_ID)
    else: print('Project: bundle ID already', BUNDLE_ID)
else: print('WARNING: project.pbxproj not found - bundle ID not checked')

delegate = app / 'AppDelegate.swift'
if delegate.exists():
    s = delegate.read_text()
    if 'AVAudioSession' not in s:
        s = s.replace('import UIKit', 'import UIKit\nimport AVFoundation', 1)
        code = ('        // PulseWave: keep audio running with the screen locked / silent switch on\n'
                '        do { try AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [])\n'
                '             try AVAudioSession.sharedInstance().setActive(true) } catch { print("Audio session error: \\(error)") }\n')
        m = re.search(r'didFinishLaunchingWithOptions.*?\n(\s*)return true', s, re.S)
        if m:
            i = s.index('return true', m.start()); i = s.rfind('\n', 0, i) + 1
            s = s[:i] + code + s[i:]; delegate.write_text(s); print('AppDelegate: audio session added')
        else: print('WARNING: could not find didFinishLaunching in AppDelegate.swift - background audio session NOT patched')
    else: print('AppDelegate: already patched')
else: print('WARNING: AppDelegate.swift not found')

icon = Path('resources/AppIcon-1024.png'); n = 0
if icon.exists():
    for dest in Path('ios/App/App/Assets.xcassets').glob('AppIcon.appiconset/*.png'):
        shutil.copyfile(icon, dest); n += 1
print(f'App icon: replaced {n} file(s)')
