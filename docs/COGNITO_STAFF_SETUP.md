# M11 Cognito staff setup

## Email MFA change in progress — December 2, 2026

Lot chose email codes for invited team members only. Keep `AllowAdminCreateUserOnly` true and do not expose self-registration. The server callback now requires `pwd`, `email_otp`, and `mfa` in both verified token `amr` claims, a matching subject, and `EMAIL_OTP` in `GetUser.UserMFASettingList`. A Cognito identity without a mapped staff record and explicit access role receives no session. The local fictional rehearsal still uses authenticator codes.

Lot verified `lotstarr@gmail.com` as the SES sender in `us-west-2` and approved Cognito's email service-linked IAM role. AWS approved SES production sending access on December 2, 2026 (case `179623341800862`); the SES account dashboard shows a healthy account and a sending quota. A test message sent through SES to Lot's Gmail account arrived in Spam. Its headers show DKIM/SPF pass for `amazonses.com` and DMARC failure for the `gmail.com` From domain. Choose a sender domain whose DNS can be configured for aligned authentication, then verify inbox delivery before team rollout. The live pool has required email MFA, TOTP disabled, SES `DEVELOPER` delivery from `INTEX Staff <lotstarr@gmail.com>`, admin-only recovery, and disabled self-registration. It still has zero users. Record a real two-factor login and recipient delivery before activating production staff routes. Source: [AWS MFA setup](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-mfa.html), [token authentication method claims](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-step-up-authentication.html), [account recovery](https://docs.aws.amazon.com/cognito/latest/developerguide/managing-users-passwords.html), [SES email delivery](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-email.html).

### Prepared sender domain

An SES identity for `intex.lotholmstead.com` was created in `us-west-2` with 2048-bit Easy DKIM. It is **verification pending** until the following records are added to the `lotholmstead.com` Cloudflare DNS zone. Use CNAME with **DNS only** (no proxy). In Cloudflare's zone, enter each `Name` below; if Cloudflare auto-appends `lotholmstead.com`, omit that suffix in the Name field. Do not switch Cognito's From address until SES reports Verified and a new Gmail test reaches the inbox with aligned DMARC.

| Type | Full name | Target |
| --- | --- | --- |
| CNAME | `2ngb6vnrlz4uuwfc7vp27xw2ox2oiwpn._domainkey.intex.lotholmstead.com` | `2ngb6vnrlz4uuwfc7vp27xw2ox2oiwpn.dkim.amazonses.com` |
| CNAME | `lb2q5776yniwr6243yzw2gn2uuovftkm._domainkey.intex.lotholmstead.com` | `lb2q5776yniwr6243yzw2gn2uuovftkm.dkim.amazonses.com` |
| CNAME | `o7u6d3rm2in6twe2nbwa2hhs5urdo75s._domainkey.intex.lotholmstead.com` | `o7u6d3rm2in6twe2nbwa2hhs5urdo75s.dkim.amazonses.com` |

The proposed From address is `INTEX Staff <login@intex.lotholmstead.com>`. The domain choice and Cloudflare DNS change still need Lot's confirmation/access. The existing `lotstarr@gmail.com` SES identity and Cognito From setting remain in place meanwhile.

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

`createStaffOauthStore` saves a one-time, ten-minute state hash, PKCE verifier and nonce in PostgreSQL. The login route sets a `Secure`, `HttpOnly`, `SameSite=Lax` state cookie for the cross-site return from Cognito. The callback requires matching state and consumes it before exchanging the code. The provider verifies ID and access JWT signatures, pool, client, token use, subject and nonce; both verified tokens must report password and email-code MFA in their `amr` claims. `GetUser` must show an enrolled `EMAIL_OTP` factor. Only then can the database-mapped staff session be issued. AWS documents that a first sign-in can issue tokens during MFA enrollment, so required pool MFA alone is insufficient.

The login router is mounted only when `createApp({ staffAuth })` is explicitly supplied; the production entry point calls `createApp()` without it. An integration test uses fake Cognito responses to exercise login, session status, anonymous denial, viewer write denial, role change and logout through the real Express app. The login-start route now requires a shared PostgreSQL limiter (30 starts per minute by default); it returns 429 with `Retry-After` on a burst and 503 when the store fails. Before activation, finish the HTTPS origin, configure the environment without secrets in Git, apply migrations 012–015 to the production database, grant staff roles deliberately, and run real managed-login/MFA/role/logout tests. The Cognito resource setup does not grant access or count as M11 acceptance.

Sources: [Cognito MFA](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-mfa.html), [PKCE](https://docs.aws.amazon.com/cognito/latest/developerguide/using-pkce-in-authorization-code.html), [JWT verification](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-verifying-a-jwt.html), [GetUser](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_GetUser.html), [pricing](https://aws.amazon.com/cognito/pricing/).
