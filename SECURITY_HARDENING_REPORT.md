# CANDLER.DEV SECURITY HARDENING REPORT

**Date:** 2026-11-12  
**Prepared for:** Cameron Carter, Arteja Grier  
**Scope:** candler-dev — Next.js 16 / Supabase / Cloudflare R2 / Paddle  
**Status:** Phase 1 hardening complete — pending live-environment verification

---

## Executive Summary

Five confirmed blockers from the security inspection have been addressed in
source code. Zero commits have been made. Zero production systems have been
modified. Live-environment verification (R2 bucket privacy, Supabase RLS in
production) requires manual steps by an operator with Cloudflare and Supabase
dashboard access.

---

## Changes Made

### 1. Next.js Critical RCE — FIXED

**CVE / Advisory:** GHSA-2464-fhr4-w9xw  
**Severity:** Critical  
**Before:** `next@16.3.8`, `eslint-config-next@16.3.8`  
**After:** `next@16.4.6`, `eslint-config-next@16.4.6`

```
npm install next@16.4.6 eslint-config-next@16.4.6
```

Verification: `npm audit` shows 0 critical vulnerabilities after upgrade.

---

### 2. Zod High Vulnerability — FIXED

**CVE / Advisory:** GHSA-mrhx-c7xc-m3w5 (memory exhaustion via regex)  
**Severity:** High  
**Before:** `zod` prior to 4.6.7  
**After:** `zod@4.6.7`

```
npm install zod@4.6.7
```

---

### 3. sharp and brace-expansion High Vulnerabilities — FIXED

Resolved as a side-effect of the Next.js upgrade (which pulled in patched
transitive dependencies) and a follow-on `npm audit fix` run.

---

### 4. Security Headers — FIXED

**File modified:** `next.config.ts`

The `headers()` function now emits the following on every route (`/(.*)`):

| Header | Value |
|--------|-------|
| `X-Frame-Options` | `DENY` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` |
| `Content-Security-Policy` | (see below) |

**CSP directives:**

```
default-src 'self';
script-src 'self' 'unsafe-inline' https://cdn.paddle.com;
style-src 'self' 'unsafe-inline';
font-src 'self' data:;
img-src 'self' data: blob: https:;
connect-src 'self' https://api.paddle.com https://sandbox-api.paddle.com
            <NEXT_PUBLIC_SUPABASE_URL> <wss://NEXT_PUBLIC_SUPABASE_URL>
            <R2_ENDPOINT origin>;
frame-src https://buy.paddle.com https://checkout.paddle.com
          https://sandbox-buy.paddle.com https://sandbox-checkout.paddle.com;
frame-ancestors 'none';
object-src 'none';
base-uri 'self';
upgrade-insecure-requests
```

The Supabase origin (HTTP + WSS) and R2 endpoint origin are extracted at
runtime from env vars. Neither credential value is ever used in the header —
only the URL origin (`scheme://host`).

**Why `'unsafe-inline'` remains:**

- `script-src`: Required by the `THEME_BOOT_SCRIPT` inline `<script>` in
  `app/layout.tsx` and by Next.js App Router's React hydration markers.
- `style-src`: Required by Next.js `@font-face` inlining for `next/font/google`.

**Phase 2 hardening path (not in scope for this engagement):**  
Migrate `THEME_BOOT_SCRIPT` to a hashed external asset and use per-request
nonces for any remaining inline scripts. This eliminates `'unsafe-inline'` from
both `script-src` and `style-src`, leaving a strict nonce-only CSP.

**Why HSTS is omitted:**  
Vercel manages HSTS for the `candler.dev` custom domain at the platform level.
Adding it here would apply it to preview deployments on `vercel.app` subdomains,
which is undesirable.

---

### 5. Security Headers Regression Tests — ADDED

**File created:** `tests/security-headers.test.ts`

16 tests covering:
- Presence of all five required security headers
- Exact values for X-Frame-Options, X-Content-Type-Options, Referrer-Policy
- CSP `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`,
  `upgrade-insecure-requests`
- CSP `script-src` includes Paddle CDN
- CSP `frame-src` includes all four Paddle checkout origins (live + sandbox)
- CSP `connect-src` includes both Paddle API endpoints
- Dynamic expansion: Supabase origin (HTTP + WSS) added from env var
- Dynamic expansion: R2 origin added from env var
- Error resilience: malformed `R2_ENDPOINT` and `NEXT_PUBLIC_SUPABASE_URL` do
  not throw or inject garbage into the CSP

**All 305 suite tests pass. 0 failures.**

---

## Live-Environment Verification Required

The following cannot be confirmed from source code alone.

### R2 Bucket Privacy — NOT VERIFIED

**Code-level evidence (confirms private-bucket design):**
- `lib/cloud/storage.ts` has `import "server-only"` — no credentials reach
  the browser.
- All R2 access uses pre-signed URLs: `PutObjectCommand` (900 s), `GetObjectCommand`
  (300 s). Pre-signed downloads only function if the bucket is **private**.
  A public bucket serves objects without any signature; Candler's download flow
  is architecturally incompatible with a public bucket.
- Object keys are `${userId}/${workspaceId}/${fileId}` with UUID validation —
  cross-user key guessing is not feasible (but only meaningful on private buckets).
- CORS (`r2-cors.ts`) restricts `PUT/GET/HEAD` to `candler.dev`,
  `www.candler.dev`, and `localhost:3002`. CORS is NOT a privacy mechanism —
  it only affects browser preflight. Direct API access bypasses CORS entirely.

**Manual verification steps (requires Cloudflare dashboard access):**

1. Log in to the Cloudflare dashboard → **R2** → click the production bucket.
2. Under the **Settings** tab → **Public Access** → confirm "Public R2.dev
   Subdomain" shows **Access Disabled**.
3. Confirm no custom domain is configured for public serving of objects.
4. Optionally: attempt a direct unauthenticated GET of a known object key
   (without a signed URL). The response must be `403 Forbidden` or
   `401 Unauthorized`.
5. Verify CORS rules match the `R2_BROWSER_PUT_CORS` configuration in
   `lib/cloud/r2-cors.ts`:
   - `AllowedOrigins`: `candler.dev`, `www.candler.dev`, `localhost:3002`
   - `AllowedMethods`: `PUT`, `GET`, `HEAD`
   - `AllowedHeaders`: `content-type`, `content-md5`, `x-amz-checksum-sha256`,
     `x-amz-checksum-algorithm`, `x-amz-content-sha256`
   - `MaxAgeSeconds`: 86400

**R2 LIVE PRIVACY: NOT VERIFIED**

---

### Supabase RLS — NOT VERIFIED

**Migration-level evidence reviewed:**

| Table | RLS | Authenticated access |
|-------|-----|----------------------|
| `workspaces` | Enabled | SELECT (member or owner), INSERT/UPDATE/DELETE (owner only) |
| `workspace_members` | Enabled | SELECT (member), write (workspace owner only) |
| `projects` | Enabled | All ops require workspace membership + owner check |
| `secrets` | Enabled | All ops require workspace membership AND `owner_id = auth.uid()` |
| `authenticator_entries` | Enabled | Same as secrets |
| `recovery_code_sets` | Enabled | Same as secrets |
| `cloud_files` | Enabled | SELECT only (migration 0005); no authenticated write policy |
| `cloud_folders` | Enabled | SELECT only (migration 0005); no authenticated write policy |
| `cloud_upload_authorizations` | Enabled | No authenticated policy; service-role only |
| `vault_recovery_phrases` | Enabled | `REVOKE ALL FROM anon, authenticated, public` — service-role only |
| `audit_events` | Enabled | SELECT for workspace members; writes service-role only |
| `subscriptions` | Enabled | SELECT for workspace members + owner; writes service-role only |

`is_workspace_member()` is `SECURITY DEFINER` with `set search_path=''` —
protects against search-path injection.

**SQL queries for Cameron to run in Supabase SQL Editor:**

```sql
-- 1. Confirm RLS is enabled on all public tables
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;
-- Expected: rowsecurity = true for every row

-- 2. Review all active RLS policies
SELECT tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, cmd;

-- 3. Confirm vault_recovery_phrases has no anon or authenticated grants
SELECT grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name = 'vault_recovery_phrases'
ORDER BY grantee;
-- Expected: only service_role rows

-- 4. Confirm cloud_upload_authorizations has no authenticated RLS policies
SELECT policyname, cmd, qual
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'cloud_upload_authorizations';
-- Expected: empty result set

-- 5. Confirm cloud_files has only SELECT for authenticated (no INSERT/UPDATE/DELETE)
SELECT policyname, cmd
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'cloud_files'
  AND roles @> ARRAY['authenticated']::name[]
ORDER BY cmd;
-- Expected: exactly one row with cmd = 'SELECT'

-- 6. Confirm cloud_folders has only SELECT for authenticated
SELECT policyname, cmd
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'cloud_folders'
  AND roles @> ARRAY['authenticated']::name[]
ORDER BY cmd;
-- Expected: exactly one row with cmd = 'SELECT'

-- 7. Confirm is_workspace_member is SECURITY DEFINER with search_path locked
SELECT proname, prosecdef, proconfig
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public' AND p.proname = 'is_workspace_member';
-- Expected: prosecdef = true, proconfig contains 'search_path='

-- 8. Confirm all migrations have been applied (count should equal 13)
SELECT COUNT(*) FROM supabase_migrations.schema_migrations;
-- Expected: 13 (or more if newer migrations exist)
```

**PRODUCTION RLS: NOT VERIFIED**

---

## Remaining Open Findings (not in scope for this phase)

### Medium — HMAC Key Reuse

**Location:** `lib/security/vault-unlock.ts`, `lib/security/step-up.ts`

Both vault-unlock tokens and step-up tokens are HMAC-SHA256 signed using
`CANDLER_ENCRYPTION_KEY_V1` — the same key used for AES-256-GCM encryption
of vault secrets. The tokens use different payload prefixes (`vault-unlock.`
vs no prefix), which prevents cross-domain forgery in practice, but sharing
one key across three cryptographic contexts (encryption, vault-unlock HMAC,
step-up HMAC) violates key-separation principles.

**Recommended fix:** Derive separate keys:
```
CANDLER_VAULT_HMAC_KEY   # vault-unlock tokens
CANDLER_STEPUP_HMAC_KEY  # step-up tokens
```
This is a breaking change requiring token invalidation. Coordinate with a
maintenance window.

### Low — `'unsafe-inline'` in CSP

Addressed in Phase 4 notes above. See Phase 2 hardening path.

### Informational — dev-only npm audit (7 moderate)

All 7 remaining moderate vulnerabilities are in `@typescript-eslint` packages
used only in the development toolchain. They have no production exposure.
`npm audit fix --force` would resolve them but risks unintended major-version
upgrades; defer to a dedicated dependency upgrade cycle.

---

## Regression Results

| Check | Result |
|-------|--------|
| `npx tsc --noEmit` | PASS — 0 type errors |
| `npm run lint` | PASS — 0 lint warnings |
| `npm test` (305 tests) | PASS — 305/305 |
| `npm audit` critical | 0 |
| `npm audit` high | 0 |
| `npm audit` moderate (dev-only) | 7 (unchanged, dev toolchain only) |

---

## Files Changed

| File | Change |
|------|--------|
| `package.json` | `next` → 16.4.6, `eslint-config-next` → 16.4.6, `zod` → 4.6.7 |
| `package-lock.json` | Updated by npm install |
| `next.config.ts` | Added `headers()` with CSP and four companion headers |
| `tests/security-headers.test.ts` | New — 16 regression tests for security headers |

---

## Preserved Systems (confirmed untouched)

- Sky system (Sunrise / Daytime / Sunset / Night / Stars / Flying Star)
- Vault phrase, AES-256-GCM encryption, scrypt KDF, vault unlock flow
- Paddle billing (Free 10 GB / Pro $18 50 GB / Cloud500 $29 / Cloud1TB $39)
- Cloudflare R2 zero-exclusion cloud backup policy
- Supabase RLS migrations
- All uncommitted feature work present at session start

---

*This report covers code-level changes and inspection findings only.*  
*No production systems were modified, accessed, or tested.*  
*Live verification of R2 bucket privacy and Supabase RLS requires operator action.*
