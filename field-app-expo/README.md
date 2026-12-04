# SRCA Field Notes — Expo

This is the Android-first Expo field reporting prototype, owned by Jacob Irish. The website's `/field/` page provides the Android download and installation steps; report entry happens in the Android app. Use demo data for this Android preview.

## Open in VS Code

Open `field-app-expo/` as its own folder and run `npm ci` there. The app uses Expo SDK 58.1, Expo Router, `@expo/ui`, and modules for SQLite, location, and photo selection.

## Run on Android

1. Install **Expo Go** on an Android phone.
2. In a terminal opened in this folder, run:

   ```powershell
   npx --yes @expo/agent-cli@latest dev --android
   ```

3. Scan the terminal QR code using Expo Go. Keep the phone and computer on the same network.

## Build an installable APK

`eas.json` contains a `preview` profile configured for an Android APK. After this project is linked to the Expo account, run:

```powershell
npx --yes eas-cli@latest build --platform android --profile preview
```

When the build finishes, use the artifact/install link in the EAS build page to download the APK on the Android phone. The website’s `/field` page uses the [Field Notes Android preview prerelease](https://github.com/BYUISJC-team-308/INTEX/releases/tag/field-notes-android-preview). Keep the published asset name `field-notes-android.apk` when replacing the approved download so the link stays stable.

The existing preview APK received the [Preview 01 update](https://expo.dev/accounts/remmyflaps/projects/field-app-expo/updates/e441bd3c-1c55-493e-a601-5954ec829bf2) on Jacob’s phone. Publishing needs access to the linked EAS project. The team website deployment does not build or publish the APK.

## Current scope

- Captures visits, people served, business metrics, and stories.
- Shares visit, metric and consent rules with the web app. It requests staff permission before allowing photo selection and confirms names per photo or story.
- Saves signed-in reports to local SQLite and sends their details on reconnect. Saved reports can be searched and filtered by visit date or location. Rows saved by older builds without a recorded owner stay on the device and are excluded from account-scoped sync.
- Sign in with a configured Cognito user pool, app client, hosted domain, and staff account. Report sync also needs a configured HTTPS API URL.
- New entries start with a local `pending` review status; approval and rejection require the staff review workflow.
- Copies photos to app storage, then sends bounded review copies after the report receipt. After a disconnect the app asks which photos arrived and resumes with the missing files. The original staff account can also sync photos still present on its device for previously submitted reports.

## Design system

The Expo design-system and native-UI guidance is applied in `src/theme/index.ts`. Use its color, type, spacing, and radius tokens when adding screens or changing styles; keep Android controls and navigation platform-native.

The package id in `app.json` is a placeholder and must be checked for availability before a Google Play release. This prototype uses unencrypted local SQLite; use demo data only until local encryption and the privacy/access-control review are complete.

## AWS sync configuration

Copy `.env.example` to `.env.local` and fill in the Cognito values. Leave the API URL empty until the report endpoint is ready. Never put AWS credentials, client secrets, or database credentials in this app. The mobile Cognito app client must be public (no client secret), use the authorization-code flow with PKCE, and register `fieldappexpo://auth` as a callback.

Staff sign-in requires a development or standalone Android build because Expo Go uses a temporary callback URL. Report sync requires an HTTPS API URL. Report submission also requires an approved database role and membership in the `field-staff` or `field-admins` Cognito group. A signed-in field staff account is required to record or sync reports.

## Android preview checks

- Sign in, open a new report, disconnect and save a fictional entry. Restart the app to check local persistence. Reconnect and find the same report ID in staff review.
- For S11, install the same preview on two devices and sign in with the account that created a fictional pending report. Download that report by ID on both devices. Go offline, save different notes on each device, and reconnect the devices one at a time. Verify the first edit syncs and the second is sent for admin review. Use the incoming version in Admin and verify that the second device's **Check conflict resolution** retrieves the chosen version.
- Set `EXPO_PUBLIC_CHECK_EMAIL_MFA=true` to display whether the sign-in and refreshed sessions contain the expected MFA claims and Cognito scope. Leave it unset in regular builds.

Connectivity research and its current product implications are in [`docs/connectivity-research.md`](docs/connectivity-research.md).
