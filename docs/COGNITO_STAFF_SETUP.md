# M11 Cognito staff setup

Observed December 1, 2026 in Lot's AWS account `272175291884`, `us-west-2`:

| Resource | Value | Verified setting |
| --- | --- | --- |
| User pool | `us-west-2_R3bK8iICf` | Essentials, invite-only, deletion protection on, MFA required, TOTP enabled |
| Public web client | `45i7motb84dgnoq044pre4k038` | No client secret; authorization code only; token revocation and refresh rotation on |
| Hosted domain | `intex-team308-staff-272175291884.auth.us-west-2.amazoncognito.com` | Active, managed login version 2, default branding |
| Callback | `https://intex.3-08.is404.net/api/auth/callback` | Registered only; no production callback route is mounted |
| Logout redirect | `https://intex.3-08.is404.net/admin` | Registered |

The app client permits `openid`, `email`, and `aws.cognito.signin.user.admin`; the last scope allows the server to call Cognito `GetUser` with the access token. There are currently no Cognito users and no staff access grants. No identity pool or direct AWS credentials for the browser are needed.

## Callback boundary

`createStaffOauthStore` saves a one-time, ten-minute state hash, PKCE verifier and nonce in PostgreSQL. The login route sets a `Secure`, `HttpOnly`, `SameSite=Lax` state cookie for the cross-site return from Cognito. The callback requires matching state and consumes it before exchanging the code. The provider verifies ID and access JWT signatures, pool, client, token use, subject and nonce; then `GetUser` must show an enrolled `SOFTWARE_TOKEN_MFA`. Only then can the database-mapped staff session be issued. AWS documents that a first sign-in can issue tokens during MFA enrollment, so required pool MFA alone is not proof of completed TOTP setup.

The login router is mounted only when `createApp({ staffAuth })` is explicitly supplied; the production entry point calls `createApp()` without it. An integration test uses fake Cognito responses to exercise login, session status, anonymous denial, viewer write denial, role change and logout through the real Express app. The login-start route now requires a shared PostgreSQL limiter (30 starts per minute by default); it returns 429 with `Retry-After` on a burst and 503 when the store fails. Before activation, finish the HTTPS origin, configure the environment without secrets in Git, apply migrations 012–015 to the production database, grant staff roles deliberately, and run real managed-login/MFA/role/logout tests. The Cognito resource setup does not grant access or count as M11 acceptance.

Sources: [Cognito MFA](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-mfa.html), [PKCE](https://docs.aws.amazon.com/cognito/latest/developerguide/using-pkce-in-authorization-code.html), [JWT verification](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-verifying-a-jwt.html), [GetUser](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_GetUser.html), [pricing](https://aws.amazon.com/cognito/pricing/).
