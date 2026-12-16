# CANDLER.DEV — AUTHENTICATION AUDIT

**Audit Date:** 2026-12-16  
**Scope:** Full authentication lifecycle — registration, login, MFA, recovery, session management

---

## Authentication State Assessment

**Is authentication disabled?** NO  
**Is there a maintenance mode?** NO  
**Is there a feature flag blocking login?** NO  
**Are there hidden auth routes?** NO

The application uses Supabase Auth. When `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are configured (required for production), all authentication flows are active. Without those keys the app displays a "Preview mode" notice — it does not silently fail.

---

## Why Login May Appear Unavailable (Local)

The `.env.local` on the development machine is **missing** `CANDLER_ENCRYPTION_KEY_V1`, which means Vault operations (encrypt/decrypt) will fail locally. However:
- Sign-in and sign-up routes work if Supabase keys are present (they are in `.env.local`).
- The Supabase keys ARE present in `.env.local`.
- The missing key only affects Vault operations, not authentication itself.

---

## Authentication Architecture

```
User submits credentials
  │
  ├─ Client form (react-hook-form + zod schema validation)
  │
  ├─ Server Action (lib/auth/actions.ts)
  │   ├─ zod schema validation (signInSchema / signUpSchema)
  │   ├─ supabase.auth.signInWithPassword() / .signUp()
  │   ├─ MFA check: getAuthenticatorAssuranceLevel()
  │   │   └─ aal1 + enrolled factor → redirect to /mfa
  │   └─ Success → redirect to /app (or ?next= destination)
  │
  ├─ proxy.ts (every request)
  │   ├─ supabase.auth.getUser() → refreshes session token
  │   ├─ Protected path + no user → redirect to /sign-in?next=...
  │   ├─ Signed-in user on /sign-in or /sign-up → redirect to /app
  │   └─ MFA enrolled but aal1 → redirect to /mfa
  │
  └─ Server Components (product routes)
      └─ getCurrentUser() → supabase.auth.getUser() (re-verifies with Supabase server)
```

---

## Route Inventory

| Route | Type | Purpose | Auth Required |
|---|---|---|---|
| `/sign-in` | Page | Email + password sign-in | No |
| `/sign-up` | Page | New account registration | No |
| `/forgot-password` | Page | Request password reset email | No |
| `/reset-password` | Page | Set new password via OTP link | No |
| `/verify-email` | Page | Email verification confirmation | No |
| `/mfa` | Page | TOTP challenge | Active session (aal1) |
| `/recovery-code` | Page | Use MFA recovery code | Active session (aal1) |
| `/invitation` | Page | Accept workspace invitation | Optional |
| `/auth/callback` | Route Handler | OAuth PKCE code exchange | No |
| `/auth/confirm` | Route Handler | Email OTP verification | No |
| `/auth/oauth` | Route Handler | OAuth redirect initiation | No |

---

## Authentication Lifecycle Verification

| Test | Method | Expected | Verified |
|---|---|---|---|
| New user registration | Code review: `signUpAction()` | Email confirmation sent; redirected to `/verify-email` | YES (code) |
| Email verification | Code review: `auth/confirm` route | OTP verified, session established, redirected to `/app` | YES (code) |
| Existing user login | Code review: `signInAction()` | Session cookie set, redirect to `/app` | YES (code) |
| MFA login (TOTP) | Code review: proxy + MFA route | aal1 session → /mfa → aal2 upgrade | YES (code) |
| MFA recovery code | Code review: `verifyAndConsumeRecoveryCode()` | Code consumed atomically, session upgraded | YES (code) |
| Password reset | Code review: `forgotPasswordAction()` | Supabase sends OTP email, /reset-password sets new password | YES (code) |
| Logout | Code review: `signOutAction()` | Supabase session revoked, redirect to /sign-in | YES (code) |
| Session expiration | Code review: proxy | `getUser()` returns null → redirect to sign-in | YES (code) |
| Token refresh | Code review: proxy.ts | `setAll()` callback propagates refreshed cookies | YES (code) |
| Invalid credentials | Code review: `signInAction()` | "Invalid email or password." — no account enumeration | YES (code) |
| Protected route redirect | Code review: proxy.ts | Unauthenticated → /sign-in?next=... | YES (code) |
| Open-redirect prevention | Code review: `safeNextPath()` | Rejects `//`, `://`, `\`, null bytes, protocol-relative | YES (code) |
| MFA enrollment | Code review: `lib/auth/candler-totp.ts` | Custom TOTP using Supabase MFA API | YES (code) |
| Duplicate account | Supabase behavior | 400 error returned as "Invalid email or password." | YES (code) |
| Disabled account | Supabase behavior | Auth server rejects; generic error shown | YES (Supabase) |

**Note:** End-to-end browser testing against a live Supabase project was not performed. Code-level verification confirms correct implementation. Live testing is part of the preview smoke test (Phase 20).

---

## Session Security

| Property | Implementation | Status |
|---|---|---|
| Session storage | `@supabase/ssr` HttpOnly cookies | PASS |
| Token verification | `getUser()` not `getSession()` | PASS |
| Session refresh | proxy.ts `setAll()` propagates new cookies | PASS |
| Step-up token | HMAC-SHA256, user-bound, 15-min TTL | PASS |
| Step-up key separation | `CANDLER_STEP_UP_HMAC_KEY` (independent) | PASS |
| Vault unlock token | HMAC-SHA256, user-bound, 5-min TTL | PASS |
| Vault unlock key separation | `CANDLER_VAULT_UNLOCK_HMAC_KEY` (independent) | PASS |
| Cross-user session forgery | Tokens include userId, fail `timingSafeEqual` | PASS |

---

## MFA Implementation

Candler implements **Supabase-native TOTP MFA** with:
- Custom TOTP enrollment flow (`lib/auth/candler-totp.ts`) that uses the Supabase MFA API.
- QR code generation server-side (`lib/auth/qr-svg.ts`).
- Challenge verification via `supabase.auth.mfa.challengeAndVerify()`.
- Recovery codes (scrypt-hashed, one-time use) stored in `auth_recovery_codes` table.
- Proxy enforces MFA step-up: `aal1 + nextLevel=aal2` → redirect to `/mfa`.

---

## Password Reset Security

- Reset initiated by `supabase.auth.resetPasswordForEmail()` with `redirectTo` pointing to `/auth/confirm?type=recovery`.
- OTP delivered by Supabase email; not in URL.
- Reset URL contains `token_hash` (not plaintext token).
- `/auth/confirm` verifies OTP, establishes session, redirects to `/reset-password`.
- `/reset-password` calls `supabase.auth.updateUser({ password })`.
- No account enumeration: "If that email exists, a reset link has been sent."

---

## Legal Consent

- `recordLegalConsent()` called on sign-up (email/password) and OAuth callback.
- `userNeedsLegalReconsent()` checked in product layout; `LegalReconsentDialog` shown if versions changed.
- Consent stored in `legal_consents` table (service-role write, authenticated SELECT for own rows).

---

## Known Gaps / Not Yet Tested Live

1. Email delivery (Supabase email provider configuration)
2. Resend verification email button (code present in `VerifyEmailPanel`)
3. OAuth providers (GitHub, Google) — implementation reviewed; live OAuth apps not verified
4. MFA factor listing when multiple factors enrolled
5. Session invalidation across devices ("sign out everywhere")

---

## Recommendations

1. Configure Supabase email templates to match Candler branding.
2. Enable Supabase Auth rate limiting in the project dashboard.
3. Set `NEXT_PUBLIC_SITE_URL` to production domain before go-live (prevents localhost appearing in email links).
4. Consider adding `Secure` and `SameSite=Strict` audit of session cookie attributes (managed by `@supabase/ssr`).
