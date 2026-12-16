# CANDLER.DEV — ROUTE INVENTORY

**Audit Date:** 2026-12-16  
**Source:** `npm run build` output + file system inspection  
**Total Routes:** 65 (58 dynamic, 4 static, 3 redirects)

---

## Marketing Routes (Public)

| Route | File | Type | Auth | Status |
|---|---|---|---|---|
| `/` | `app/(marketing)/page.tsx` | Dynamic | None | IMPLEMENTED |
| `/about` | `app/(marketing)/about/page.tsx` | Dynamic | None | IMPLEMENTED |
| `/acceptable-use` | `app/(marketing)/acceptable-use/page.tsx` | Dynamic | None | IMPLEMENTED |
| `/contact` | `app/(marketing)/contact/page.tsx` | Dynamic | None | IMPLEMENTED |
| `/faq` | `app/(marketing)/faq/page.tsx` | Dynamic | None | IMPLEMENTED |
| `/features` | `app/(marketing)/features/page.tsx` | Dynamic | None | IMPLEMENTED |
| `/pricing` | `app/(marketing)/pricing/page.tsx` | Dynamic | None | IMPLEMENTED |
| `/privacy` | `app/(marketing)/privacy/page.tsx` | Dynamic | None | IMPLEMENTED |
| `/refund` | `app/(marketing)/refund/page.tsx` | Dynamic | None | IMPLEMENTED |
| `/security` | `app/(marketing)/security/page.tsx` | Dynamic | None | IMPLEMENTED |
| `/terms` | `app/(marketing)/terms/page.tsx` | Dynamic | None | IMPLEMENTED |

---

## Authentication Routes

| Route | File | Type | Auth | Status |
|---|---|---|---|---|
| `/sign-in` | `app/(auth)/sign-in/page.tsx` | Dynamic | Redirect if signed in | IMPLEMENTED |
| `/sign-up` | `app/(auth)/sign-up/page.tsx` | Dynamic | Redirect if signed in | IMPLEMENTED |
| `/signup` | `app/(auth)/signup/page.tsx` | Dynamic | Redirect if signed in | IMPLEMENTED (alias) |
| `/login` | Redirect → `/sign-in` | — | — | REDIRECT |
| `/forgot-password` | `app/(auth)/forgot-password/page.tsx` | Dynamic | None | IMPLEMENTED |
| `/reset-password` | `app/(auth)/reset-password/page.tsx` | Dynamic | Active session | IMPLEMENTED |
| `/verify-email` | `app/(auth)/verify-email/page.tsx` | Dynamic | None | IMPLEMENTED |
| `/mfa` | `app/(auth)/mfa/page.tsx` | Dynamic | aal1 session | IMPLEMENTED |
| `/recovery-code` | `app/(auth)/recovery-code/page.tsx` | Dynamic | aal1 session | IMPLEMENTED |
| `/invitation` | `app/(auth)/invitation/page.tsx` | Dynamic | Optional | IMPLEMENTED |
| `/auth/callback` | `app/auth/callback/route.ts` | Route Handler | None | IMPLEMENTED |
| `/auth/confirm` | `app/auth/confirm/route.ts` | Route Handler | None | IMPLEMENTED |
| `/auth/oauth` | `app/auth/oauth/route.ts` | Route Handler | None | IMPLEMENTED |

---

## Product Routes (Protected)

| Route | File | Type | Auth | Status |
|---|---|---|---|---|
| `/app` | `app/(product)/app/page.tsx` | Dynamic | Required | IMPLEMENTED |
| `/app/activity` | `app/(product)/app/activity/page.tsx` | Dynamic | Required | IMPLEMENTED |
| `/app/agent` | `app/(product)/app/agent/page.tsx` | Dynamic | Required | IMPLEMENTED |
| `/app/cloud` | `app/(product)/app/cloud/page.tsx` | Dynamic | Required | IMPLEMENTED |
| `/app/onboarding` | `app/(product)/app/onboarding/page.tsx` | Dynamic | Required | IMPLEMENTED |
| `/app/projects` | `app/(product)/app/projects/page.tsx` | Dynamic | Required | IMPLEMENTED |
| `/app/projects/[id]` | `app/(product)/app/projects/[id]/page.tsx` | Dynamic | Required | IMPLEMENTED |
| `/app/search` | `app/(product)/app/search/page.tsx` | Dynamic | Required | IMPLEMENTED |
| `/app/settings` | `app/(product)/app/settings/page.tsx` | Dynamic | Required | IMPLEMENTED |
| `/app/settings/billing` | `app/(product)/app/settings/billing/page.tsx` | Dynamic | Required | IMPLEMENTED |
| `/app/settings/security` | `app/(product)/app/settings/security/page.tsx` | Dynamic | Required | IMPLEMENTED |
| `/app/vault` | `app/(product)/app/vault/page.tsx` | Dynamic | Required | IMPLEMENTED |
| `/app/vault/authenticator` | `app/(product)/app/vault/authenticator/page.tsx` | Dynamic | Required | IMPLEMENTED |
| `/app/vault/recovery` | `app/(product)/app/vault/recovery/page.tsx` | Dynamic | Required | IMPLEMENTED |

---

## Redirect Routes (Static)

| Source | Destination | Permanent |
|---|---|---|
| `/dashboard` | `/app` | Yes |
| `/vault` | `/app/vault` | Yes |
| `/projects` | `/app/projects` | Yes |
| `/projects/:id` | `/app/projects/:id` | Yes |
| `/activity` | `/app/activity` | Yes |
| `/settings` | `/app/settings` | Yes |
| `/team` | `/app/settings` | Yes |
| `/integrations` | `/app/settings` | Yes |

---

## API Routes

| Route | Method(s) | Auth | Purpose |
|---|---|---|---|
| `/api/health` | GET | None | Environment config check |
| `/api/agent` | POST | Required | OpenAI agent analysis |
| `/api/audit/observable` | POST | Required | Emit client-side observable event |
| `/api/auth/step-up` | POST | Required | Verify password, grant step-up cookie |
| `/api/authenticator/[id]/code` | GET | Required | Generate TOTP code |
| `/api/authenticator/[id]/seed` | POST | Required + step-up + phrase | Reveal encrypted TOTP seed |
| `/api/cloud/download/[id]` | GET | Required | Generate signed download URL |
| `/api/cloud/finalize` | POST | Required | Mark upload as backed_up |
| `/api/cloud/finalize/batch` | POST | Required | Batch finalize uploads |
| `/api/cloud/folders` | POST/PATCH/DELETE | Required | Create/rename/delete folders |
| `/api/cloud/items/[id]` | PATCH/DELETE | Required | Rename/move/trash file or folder |
| `/api/cloud/restore/folder/[id]` | POST | Required | Restore project from cloud |
| `/api/cloud/trash` | POST/DELETE | Required | Trash/restore/permanently delete |
| `/api/cloud/upload` | POST | Required | Authorize single file upload |
| `/api/cloud/upload/batch-authorize` | POST | Required | Authorize batch upload |
| `/api/notifications` | GET | Required | Derive live workspace notifications |
| `/api/paddle/checkout` | POST | Required | Create Paddle checkout session |
| `/api/paddle/portal` | POST | Required | Get Paddle billing portal URL |
| `/api/paddle/webhook` | POST | Paddle signature | Sync subscription from Paddle event |
| `/api/recovery/[id]/reveal` | POST | Required + step-up + phrase | Reveal recovery code set |
| `/api/search` | GET | Required | Metadata-only workspace search |
| `/api/vault/recovery-phrase` | GET/POST | Required | Check/set vault recovery phrase |
| `/api/vault/secrets/[id]/reveal` | POST | Required + step-up + phrase | Decrypt and return secret value |
| `/api/vault/unlock` | POST/DELETE | Required | Grant/revoke vault unlock cookie |

---

## Static Assets

| Route | File | Type |
|---|---|---|
| `/icon.png` | `app/icon.png` | Static |
| `/apple-icon.png` | `app/apple-icon.png` | Static |
| `/opengraph-image` | `app/opengraph-image.tsx` | Static generated |
| `/twitter-image` | `app/twitter-image.tsx` | Static generated |

---

## Proxy (Middleware)

`proxy.ts` runs on every non-static route. Responsibilities:
1. Session cookie refresh (Supabase token rotation)
2. Protected path gate: unauthenticated → redirect to `/sign-in?next=...`
3. MFA step-up: `aal1 + enrolled factor` → redirect to `/mfa?next=...`
4. Auth page bounce: authenticated user on `/sign-in` or `/sign-up` → redirect to `/app`

---

## Route Count Summary

| Category | Count |
|---|---|
| Marketing pages | 11 |
| Auth pages | 10 |
| Auth route handlers | 3 |
| Product pages | 14 |
| Redirects | 8 |
| API routes | 24 |
| Static assets | 4 |
| **Total** | **74** |
