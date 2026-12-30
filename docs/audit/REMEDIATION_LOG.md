# CANDLER.DEV — REMEDIATION LOG

**Period:** 2026-11-12 (original) through 2026-12-30 (current re-audit)  
**Engineer:** Arteja Grier

---

## Previous Audit Remediations (2026-11-12)

### REM-01 — Next.js RCE Patch
- **Finding:** GHSA-2464-fhr4-w9xw (Critical)
- **Fix:** `next@16.3.8` → `16.4.6`, `eslint-config-next@16.4.6`
- **Commit:** 37a6e70 `fix(security): harden Candler dependencies and application security`
- **Verified:** `npm audit` shows 0 critical post-upgrade

### REM-02 — Zod High Vulnerability
- **Finding:** GHSA-mrhx-c7xc-m3w5 (High) — memory exhaustion via regex
- **Fix:** `zod` → `4.6.7`
- **Commit:** 37a6e70

### REM-03 — Security Headers
- **Finding:** Missing X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, CSP
- **Fix:** Added `headers()` to `next.config.ts` with all 5 headers and full CSP
- **Commit:** 37a6e70
- **Tests:** 16 tests added in `tests/security-headers.test.ts`

### REM-04 — HMAC Key Separation (Medium)
- **Finding:** `CANDLER_ENCRYPTION_KEY_V1` used for three different cryptographic purposes
- **Fix:** Added `CANDLER_VAULT_UNLOCK_HMAC_KEY` and `CANDLER_STEP_UP_HMAC_KEY`; each module reads its own env var and throws if absent; `lib/env-validation.ts` validates all three
- **Commit:** 48c621c `fix(security): separate Vault and step-up HMAC keys`
- **Files changed:** `lib/security/vault-unlock.ts`, `lib/security/step-up.ts`, `lib/env-validation.ts`, `.env.example`

---

## This Audit Remediations (2026-12-16)

### REM-05 — TypeScript Build Failure (P1)
- **Finding:** `tests/security-headers.test.ts:7` — TS5097: import path ending in `.ts` requires `allowImportingTsExtensions`
- **Impact:** Production build (`npm run build`) failed; deployment blocked
- **Root cause:** Test file imports `../next.config.ts` with explicit `.ts` extension. Valid for `tsx` runner but TypeScript type checker rejects without the flag. Flag is safe because `noEmit: true` is already set.
- **Fix:** Added `"allowImportingTsExtensions": true` to `tsconfig.json`
- **File changed:** `tsconfig.json`
- **Verified:** `npx tsc --noEmit` → 0 errors; `npm run build` → PASS; all 306 tests → PASS

### REM-06 — Dependency Vulnerabilities (P2)
- **Finding:** `npm audit` reported 9 vulnerabilities: 1 critical (`cross-spawn` command injection in Windows batch files, via eslint), 8 moderate (dev toolchain: `@typescript-eslint/*`, `minimatch`, `semver`)
- **Impact:** Dev toolchain only. `cross-spawn` critical applies only to Windows batch file spawning; not exploitable in Candler's server environment (Linux/macOS, no batch files)
- **Fix:** `npm audit fix` — updated eslint dependencies and typescript-eslint packages
- **Files changed:** `package-lock.json`
- **Verified:** `npm audit` → 0 vulnerabilities

---

## Open Remediations (Requires Owner)

### OA-01 — Stale Stripe Credentials in `.env.local`
- **Finding:** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_CANDLER_PRO` present in `.env.local` even though Stripe was removed from the codebase (migration 0011)
- **Risk:** If the developer machine is compromised, these credentials could be used to access the former Stripe account
- **Action:** Log in to Stripe dashboard → Developers → API keys → Revoke or roll `STRIPE_SECRET_KEY`. Remove all three variables from `.env.local`.
- **Owner:** Cameron Carter / Arteja Grier
- **Priority:** P2

### OA-02 — R2 Bucket Privacy Verification
- **Finding:** Cannot verify Cloudflare R2 bucket public-access setting from code alone
- **Action:** Log in to Cloudflare dashboard → R2 → `candler-cloud` bucket → Settings → confirm "Public R2.dev Subdomain" shows Access Disabled
- **Owner:** Cameron Carter
- **Priority:** P2

### OA-03 — Supabase RLS Production Verification
- **Finding:** Cannot verify production database RLS state from code alone
- **Action:** Run the SQL queries in `DATABASE_AUDIT.md` against the production Supabase project
- **Owner:** Cameron Carter
- **Priority:** P2

### OA-04 — Vercel Production Environment Variables
- **Finding:** Cannot confirm all required env vars are set in Vercel production environment
- **Action:** See `DEPLOYMENT_CHECKLIST.md` — verify all 15 required variables are set for Production environment (not just Preview)
- **Owner:** Cameron Carter / Arteja Grier
- **Priority:** P1

### OA-05 — Local `.env.local` Missing New HMAC Keys
- **Finding:** `.env.local` does not contain `CANDLER_VAULT_UNLOCK_HMAC_KEY`, `CANDLER_STEP_UP_HMAC_KEY`, or `CANDLER_ENCRYPTION_KEY_V1`
- **Action:** Generate three independent 32-byte random values: `openssl rand -base64 32` × 3; add all three to `.env.local`
- **Owner:** Arteja Grier
- **Priority:** P2 (local only; production keys should already be on Vercel from previous audit)

---

## Files Changed in This Audit (2026-12-16)

| File | Change | Reason |
|---|---|---|
| `tsconfig.json` | Added `allowImportingTsExtensions: true` | Fix P1 build failure (REM-05) |
| `package-lock.json` | Updated via `npm audit fix` | Fix dependency vulnerabilities (REM-06) |
| `docs/audit/*.md` | Created 12 audit documents | This audit |
| `docs/PRODUCTION_ENV_CHECKLIST.md` | Added missing HMAC key variables | Accuracy |

---

## Re-Audit Session (2026-12-30)

**Engineer:** Arteja Grier  
**Purpose:** Full production audit and remediation for tonight's launch

### REM-07 — No New Code-Level Fixes Required

All previous remediations from 2026-12-16 remain intact. No new code-level vulnerabilities discovered.

**Verification results:**
- `npm run typecheck` → 0 errors (PASS)
- `npm run lint` → 0 warnings (PASS)
- `npm run test` → 306/306 (PASS, same count as previous audit)
- `npm run build` → clean (PASS)
- `npm audit` → 0 vulnerabilities (PASS)
- Git status → clean working tree

### New Issue Noted (Non-Blocking)

**ENV-02 — `.env.local` Missing Paddle Environment Variables**
- **Finding:** `.env.local` has stale Stripe variables and is missing `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`, `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `PADDLE_PRICE_CANDLER_PRO`, `PADDLE_PRICE_CLOUD_500`, `PADDLE_PRICE_CLOUD_1TB`
- **Impact:** Local development only — billing overlay and Paddle checkout won't work locally without these. Production deployment on Vercel uses its own env vars (OA-04).
- **Action:** Add Paddle vars to `.env.local` from Paddle sandbox dashboard (local dev only). Remove stale Stripe vars. See OA-01.
- **Owner:** Arteja Grier (local dev), Cameron Carter (production Vercel — OA-04)
- **Priority:** P2 (local dev) / P1 (production — covered by OA-04)

### Open Actions Status (As Of 2026-12-30)

| ID | Description | Status |
|---|---|---|
| OA-01 | Revoke stale Stripe credentials from Stripe dashboard | OPEN — requires Cameron |
| OA-02 | Verify R2 bucket private in Cloudflare dashboard | OPEN — requires Cameron |
| OA-03 | Verify Supabase RLS policies in production | OPEN — requires Cameron |
| OA-04 | Verify all 15 Vercel production env vars | OPEN — requires Cameron/Arteja |

**None of these are code-level issues. The codebase is production-ready pending these external verifications.**

### Files Changed in Re-Audit (2026-12-30)

| File | Change | Reason |
|---|---|---|
| `docs/audit/TEST_RESULTS.md` | Updated audit date and duration | Reflect re-verification |
| `docs/audit/REMEDIATION_LOG.md` | Added re-audit section | Document this session |
| `docs/audit/TONIGHT_LAUNCH_CHECKLIST.md` | Created | New required document |
