# Nutrino Tracker

Nutrino Tracker is an Expo and React Native app for logging food, water, and weight against personal goals. It includes a searchable food database, reusable meals, daily reminders, and progress insights. The app uses Firebase email/password accounts, AsyncStorage on the device, and Cloud Firestore for per-user sync.

## Run locally

Use Node.js 22 LTS and npm. You need read access to this private repository. The checked-in Firebase client configuration points to the existing Nutrino backend, so there is no environment file to create. Use a separate Firebase project for isolated development.

```sh
git clone https://github.com/Aswin-krishnan/Nutrino-Tracker.git
cd Nutrino-Tracker
npm ci
npm run web
```

Open the local URL printed by Expo. Create a test account, follow the verification link in your email, sign in, and finish onboarding. Add a food and a water entry to today's log, reload the app, and check the dashboard totals. Use a native build to test scheduled reminders and notification permissions.

### Run on Android or iOS

| Target | Local prerequisites | First run |
| --- | --- | --- |
| Android | Android Studio, Android SDK, JDK 17, and a running emulator or USB-debugging device | `npm run android` |
| iOS | macOS, Xcode with an installed simulator runtime, and CocoaPods | `npm run ios` |

The native scripts generate the ignored platform directories, compile the app, and start Metro. After installing a development build, run `npm start` for JavaScript changes and open the installed app. Rebuild after changing native dependencies or native configuration. If Metro keeps an old bundle, restart with `npm start -- --clear`.

## Configure a separate Firebase backend

1. Create a Firebase project and register a **Web app** in its project settings. All three platforms use the Firebase JavaScript SDK.
2. Copy the web app's client configuration into [src/config/firebaseApp.ts](src/config/firebaseApp.ts). The native entry point configures session persistence with AsyncStorage. The web entry point uses Firebase's browser authentication.
3. In **Authentication → Sign-in method**, enable **Email/Password**. For local web testing, add `localhost` under **Authentication → Settings → Authorized domains** if it is absent.
4. Create the default Cloud Firestore database. Deploy the repository's [Firestore rules](firestore.rules) to your chosen project before testing cloud sync. Replace `YOUR_PROJECT_ID` below. The checked-in [.firebaserc](.firebaserc) selects the existing Nutrino project when the project flag is omitted.

```sh
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules --project YOUR_PROJECT_ID
```

Restart Expo after changing the client configuration. Sign in with a test account, save a profile and a food entry, then check Firestore for `users/{uid}/data/profile` and `users/{uid}/logs/{YYYY-MM-DD}`. If sign-in works but sync reports a permission error, confirm that the client project ID matches the project where you deployed the rules.

## Check and build

```sh
npm run typecheck
npx expo export --platform all
```

The export writes JavaScript bundles and assets to the ignored `dist/` directory. To produce an installable binary with Expo Application Services (EAS), sign in with an Expo account that has access to the project linked in [app.json](app.json).

```sh
npx eas-cli login
npx eas-cli build --profile development --platform android
npx eas-cli build --profile preview --platform android
npx eas-cli build --profile production --platform ios
```

Choose the command for the build you need. The development profile includes the development client. Android preview produces an APK for internal testing. Production builds require the platform's signing credentials. The profiles and update channels are defined in [eas.json](eas.json). For an independent release, configure your own EAS project ID, update URL, and Android and iOS application identifiers before building.

## Where to make changes

| Location | Contents |
| --- | --- |
| [app/](app/) | Expo Router screens, account flows, onboarding, and root navigation |
| [app/(tabs)/](app/%28tabs%29/) | Dashboard, food logging, reminders, studio, and profile screens |
| [src/utils/storage.ts](src/utils/storage.ts) | Local persistence, Firestore reads and writes, and pending sync |
| [src/utils/foodDatabase.ts](src/utils/foodDatabase.ts) | Built-in food catalog |
| [src/components/](src/components/) and [src/theme/](src/theme/) | Shared interface components and design tokens |
| [assets/](assets/) and [app.json](app.json) | App icons, splash artwork, and Expo platform settings |
