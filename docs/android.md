# Android

GymTrack ships as an APK built with Tauri 2: the same web interface (`src/`) inside Android's
WebView, plus two plugins for what the WebView lacks. Same approach as Haze's mobile app.

| Need | In the browser | In the APK |
|---|---|---|
| Save the backup or the CSV | `<a download>` | `plugin-dialog` (Android's "save as") + `plugin-fs` |
| Import a file | `<input type="file">` | `plugin-dialog` (Android's file picker, no type filter) + `plugin-fs` |
| Updates | — | `Updater.kt` (in `gen/android`, exposed to the WebView as `window.GymTrackUpdater`): reads `latest-android.json` from the latest Release, downloads the APK, checks its sha256 and installs it with `PackageInstaller` (`REQUEST_INSTALL_PACKAGES`). `src/lib/updater.svelte.ts` drives it, like Haze: on start it checks quietly and downloads a new version on its own (a toast says when it is ready); Update in the ⚙ menu on Home checks, follows the download in one toast and installs |
| Stopwatch notification | — | `Stopwatch.kt` (`window.GymTrackStopwatch`): while the stopwatch has time, a Live Update (standard template, ongoing, `EXTRA_REQUEST_PROMOTED_ONGOING` and `POST_PROMOTED_NOTIFICATIONS`, so Android and Samsung put it in the real-time section with the buttons in view; a custom view would disqualify it) with the time large as the title and Pause / Resume, Restart and Cancel. Android's own chronometer only shows small in the header, so while it runs `StopwatchService` (a `specialUse` foreground service) rewrites the title every second; paused it stops and the notification stays still. If Android refuses to start the service from the background, it falls back to the small chronometer. The buttons go to a receiver, so they work with the app closed. The state (`since`, `acc`) is kept in SharedPreferences: `src/lib/stopwatch.svelte.ts` sends every change (`sync`), adopts the native state on start and on return, and gets the buttons tapped with the app open through `window.__gtStopwatch`. Asks for `POST_NOTIFICATIONS` (Android 13+) the first time it starts |
| Offline | Service worker | Not needed: the files are inside the APK (the service worker isn't registered) |
| Storage | The browser's IndexedDB | The WebView's IndexedDB, inside the app's data: clearing Chrome doesn't touch it |

`src/lib/native.ts` decides which path to take (`isApp()`).

## Layout

```
src-tauri/
  Cargo.toml, build.rs   crate gymtrack (lib gymtrack_lib), only plugins, no logic
  src/lib.rs             registers the plugins and opens the window
  tauri.conf.json        id app.gymtrack, CSP, version
  capabilities/          what the WebView may call (save and open dialogs, read and write a file)
  icons/, app-icon.png   generated with `npx tauri icon src-tauri/app-icon.png`
  gen/android/           the Android Studio project (committed, like Haze). Edited by hand:
                         app/build.gradle.kts (release signing), AndroidManifest.xml (VIBRATE,
                         POST_NOTIFICATIONS, POST_PROMOTED_NOTIFICATIONS, adjustResize,
                         receivers), MainActivity.kt (edge to edge, light bar icons, JS bridges),
                         Updater.kt, Stopwatch.kt (stopwatch notification),
                         res/drawable/ic_stopwatch.xml, res/mipmap-* and ic_launcher_background (black adaptive icon),
                         values*/themes.xml (dark window and splash)
```

## Build on the PC

Needs the Android SDK and NDK (Android Studio), Java 21 and Rust with the Android targets
(`rustup target add aarch64-linux-android x86_64-linux-android`).

On Windows `tauri android build` needs developer mode (it symlinks the library into
`jniLibs`). Without it, `scripts/emulator.sh` (from Haze) builds Rust, copies the library and runs
Gradle by hand:

```bash
bash scripts/emulator.sh start      # headless emulator
bash scripts/emulator.sh install    # x86_64 debug APK, installed and opened
bash scripts/emulator.sh devtools   # the WebView's DevTools on :9222 (node scripts/cdp.mjs ...)
```

With developer mode:

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:NDK_HOME = "$env:ANDROID_HOME\ndk\30.0.14904198"
npm run android:apk                                              # arm64, for a phone
npx tauri android build --debug --target x86_64 --apk            # for the emulator
& "$env:ANDROID_HOME\platform-tools\adb.exe" install -r src-tauri\gen\android\app\build\outputs\apk\universal\debug\app-universal-debug.apk
```

`npm run android` runs it on the emulator or a connected phone with live reload.

The debug profile has no debug symbols (`[profile.dev]` in `Cargo.toml`): with them the library
weighs ~140 MB and Android kills the app for taking too long to start.

## CI

`.github/workflows/android.yml`:

- Every push to `main` and every PR: debug APK for arm64, kept 7 days as the run's artifact.
- A `vX.Y.Z` tag: release APK signed with the keystore, uploaded to that version's Release as
  `GymTrack-X.Y.Z-android.apk`, then `latest-android.json` (version, url, sha256) for the in-app
  updater. Without the keystore secrets it uploads the debug APK, warns and skips the JSON.

Caches: npm (`setup-node`), Gradle (`setup-java`), and Cargo's registry and `src-tauri/target`
(`Swatinem/rust-cache`, saved only from `main`).

## Signing (once)

Every version has to be signed with the same key, or Android refuses to install it over the
previous one (you'd have to uninstall, and lose the data unless you exported a backup).

```powershell
keytool -genkeypair -keystore gymtrack.jks -alias gymtrack -keyalg RSA -keysize 4096 -validity 36500
certutil -encode gymtrack.jks gymtrack.b64   # then remove the BEGIN/END lines
```

| Secret (Settings → Secrets and variables → Actions) | Value |
|---|---|
| `ANDROID_KEYSTORE` | `gymtrack.jks` in base64 |
| `ANDROID_KEYSTORE_PASSWORD` | the keystore password |
| `ANDROID_KEY_ALIAS` | `gymtrack` |
| `ANDROID_KEY_PASSWORD` | the key's password (can be omitted if it's the same) |

The secrets are loaded and the keystore is kept outside the repo on the dev PC (SHA-256 of the
certificate: `3A:C0:07:2A:7D:63:06:64:3C:69:EA:C7:E4:41:06:26:CB:56:F1:EE:00:61:9B:A6:82:D6:5A:13:3B:27:45:0F`).
Keep a second copy somewhere else (`*.jks` is ignored by git). For a release APK
signed on the PC, create `src-tauri/gen/android/keystore.properties` with `storeFile`,
`storePassword`, `keyAlias` and `keyPassword`.
