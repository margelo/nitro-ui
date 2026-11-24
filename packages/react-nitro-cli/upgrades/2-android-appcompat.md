# Native revision 2: AppCompat on Android

New apps already use this revision. `NitroActivity` is now an `AppCompatActivity`, so an Activity that extends it must use an AppCompat theme, or it fails at startup. Use the installed CLI's `android/project/` directory as the reference for the changes below.

1. In `app/src/main/res/values/styles.xml`, change the parent of your app theme to `Theme.Material3.DayNight.NoActionBar`. Keep your own items.
2. Add `app/src/main/res/values-night/styles.xml` with the same theme name and parent, and set `android:windowLightStatusBar` and `android:windowLightNavigationBar` to `false`. Your app then follows the system dark mode, including the status bar and navigation bar.
3. If an Activity in `AndroidManifest.xml` uses its own theme, check that it is an AppCompat theme too. A `Theme.SplashScreen` theme works when its `postSplashScreenTheme` is your app theme.
4. Run `bun run react-nitro prepare`, then build and launch the app. After success, run `bun run react-nitro upgrade --complete` and commit `android/react-nitro.json`.
