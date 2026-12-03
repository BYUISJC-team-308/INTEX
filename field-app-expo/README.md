# SRCA Field Notes — Expo

This is the Android-first Expo field reporting prototype, owned by Jacob Irish. The shared web field app runs at `/field`. Use demo data for this Android preview.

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

When the build finishes, use the artifact/install link in the EAS build page to download the APK on the Android phone. This internal test build is separate from a Google Play release and from adding a download link to the website.

The existing preview APK received the [Preview 01 update](https://expo.dev/accounts/remmyflaps/projects/field-app-expo/updates/e441bd3c-1c55-493e-a601-5954ec829bf2) on Jacob’s phone. Publishing needs access to the linked EAS project. The team website deployment does not build or publish the APK.

## Current scope

- Captures visits, people served, business metrics, and stories.
- Uses native text inputs and option sheets, just-in-time location permission, optional photo selection, and consent fields for stories/photos.
- Saves reports to local SQLite so the queue remains after restarting the app. Existing reports stay on this phone until someone chooses **Queue to send**.
- Sign in with a configured Cognito user pool, app client, hosted domain, and staff account. Report sync also needs a configured HTTPS API URL.
- New entries start with a local `pending` review status; approval and rejection require the staff review workflow.
- Photo selection stores the selected local URI in the report. Photos are not uploaded with the report; durable managed copies and resumable upload still need to be implemented.

## Design system

The Expo design-system and native-UI guidance is applied in `src/theme/index.ts`. Use its color, type, spacing, and radius tokens when adding screens or changing styles; keep Android controls and navigation platform-native.

The package id in `app.json` is a placeholder and must be checked for availability before a Google Play release. This prototype uses unencrypted local SQLite; use demo data only until local encryption and the privacy/access-control review are complete.

## AWS sync configuration

Copy `.env.example` to `.env.local` and fill in the Cognito values. Leave the API URL empty until the report endpoint is ready. Never put AWS credentials, client secrets, or database credentials in this app. The mobile Cognito app client must be public (no client secret), use the authorization-code flow with PKCE, and register `fieldappexpo://auth` as a callback.

Staff sign-in requires a development or standalone Android build because Expo Go uses a temporary callback URL. Report sync requires an HTTPS API URL. Report submission also requires an approved database role and membership in the `field-staff` or `field-admins` Cognito group. Existing local reports are not uploaded automatically; staff must queue each older report explicitly.

## Android preview checks

- Set `EXPO_PUBLIC_M20_MANUAL_SYNC=true` for the internal reconnect test. Sign in, save a fictional report, and select **Queue this report to sync** on its card. The selection survives an offline restart and sends when the phone reconnects. The card shows the report ID and the API response status. The fictional `TEST - Android inbox PR 97` report also offers a same-ID retry after it syncs.
- Set `EXPO_PUBLIC_CHECK_EMAIL_MFA=true` to display whether the sign-in and refreshed sessions contain the expected MFA claims and Cognito scope. The check displays only claim presence.

Leave both settings unset for regular builds.

Connectivity research and its current product implications are in [`docs/connectivity-research.md`](docs/connectivity-research.md).
