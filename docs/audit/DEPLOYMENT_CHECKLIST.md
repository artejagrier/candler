# CANDLER.DEV — DEPLOYMENT CHECKLIST

**Last Updated:** 2026-12-16  
**Purpose:** Pre-deployment gate for every production release

---

## Pre-Deployment Code Gates

- [ ] `npm run lint` → 0 warnings
- [ ] `npm run typecheck` → 0 errors
- [ ] `npm run test` → 306/306 (or higher) pass
- [ ] `npm run build` → clean production build
- [ ] `npm audit` → 0 high or critical vulnerabilities
- [ ] No uncommitted changes (`git status` clean)
- [ ] Branch is `main` and up to date with `origin/main`

---

## Vercel Production Environment Variables

Verify these are set for the **Production** environment in Vercel Project Settings → Environment Variables.

### Public (NEXT_PUBLIC_*)

| Variable | Required | Notes |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | YES | Must be `https://candler.dev` for production |
| `NEXT_PUBLIC_SUPABASE_URL` | YES | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | YES | Supabase publishable/anon key |
| `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` | YES | Live token (`live_...`) for production |

### Server-Only (Never NEXT_PUBLIC_)

| Variable | Required | Notes |
|---|---|---|
| `SUPABASE_SECRET_KEY` | YES | Service-role key; must NOT appear in client bundle |
| `CANDLER_ENCRYPTION_KEY_V1` | YES | 32-byte base64; rotating invalidates all Vault data |
| `CANDLER_VAULT_UNLOCK_HMAC_KEY` | YES | 32-byte base64; independent of encryption key |
| `CANDLER_STEP_UP_HMAC_KEY` | YES | 32-byte base64; independent of other keys |
| `R2_ENDPOINT` | YES | Cloudflare R2 S3 API endpoint |
| `R2_ACCESS_KEY_ID` | YES | R2 access key ID |
| `R2_SECRET_ACCESS_KEY` | YES | R2 secret access key |
| `R2_BUCKET` | YES | Private bucket name (e.g. `candler-cloud`) |
| `PADDLE_API_KEY` | YES | Live Paddle API key for production |
| `PADDLE_WEBHOOK_SECRET` | YES | From Paddle dashboard notification endpoint |
| `PADDLE_PRICE_CANDLER_PRO` | YES | Live Paddle price ID for Pro tier |
| `PADDLE_PRICE_CLOUD_500` | YES | Live Paddle price ID for Cloud 500 tier |
| `PADDLE_PRICE_CLOUD_1TB` | YES | Live Paddle price ID for Cloud 1 TB tier |
| `OPENAI_API_KEY` | OPTIONAL | Enables Candler Agent; app functions without it |
| `OPENAI_AGENT_MODEL` | OPTIONAL | Required if OPENAI_API_KEY is set |

---

## Pre-Deployment Infrastructure Checks

- [ ] Cloudflare R2 bucket `candler-cloud` — public r2.dev subdomain DISABLED (OA-02)
- [ ] Supabase RLS policies verified in production (OA-03) — run queries from `DATABASE_AUDIT.md`
- [ ] All 13 migrations applied to production Supabase project
- [ ] Supabase Auth email templates configured and tested
- [ ] Paddle live products created and price IDs match env vars
- [ ] Paddle webhook endpoint registered: `https://candler.dev/api/paddle/webhook`
- [ ] Stale Stripe credentials revoked (OA-01)

---

## Preview Smoke Test (Required Before Production)

Deploy to Vercel Preview first. Verify:

- [ ] Homepage loads at preview URL
- [ ] Security headers present (check with browser DevTools → Network)
- [ ] `/api/health` returns 200 (may return 503 if Agent not configured — acceptable)
- [ ] Sign-up form submits (email verification email received)
- [ ] Sign-in works with verified account
- [ ] Protected routes redirect unauthenticated users to `/sign-in`
- [ ] Dashboard loads after sign-in
- [ ] Vault page loads (create/list test)
- [ ] Cloud page loads
- [ ] Settings page loads
- [ ] Logout works
- [ ] Mobile layout (390px) renders correctly
- [ ] No critical browser console errors

---

## Post-Production-Deployment Checks

- [ ] `https://candler.dev` loads over HTTPS
- [ ] Certificate is valid (green lock)
- [ ] `/api/health` returns expected status
- [ ] Deployed commit hash matches expected commit
- [ ] No critical errors in Vercel runtime logs
- [ ] Sign-up and sign-in functional with dedicated test accounts
- [ ] Protected routes enforce authentication
- [ ] Existing user data accessible (Vault entries readable)

---

## Release Approval

Production deployment to `candler.dev` requires explicit approval from:

- [ ] **Arteja Grier** (Engineering)
- [ ] **Cameron Carter** (Owner)

Do not deploy to production without both approvals and all checklist items complete.

---

## Rollback Trigger

Initiate rollback immediately if any of the following occur post-deployment:

- Authentication broken for existing users
- Existing Vault entries cannot be decrypted
- Critical runtime errors in Vercel logs
- Unauthorized data access detected
- Paddle webhooks failing (subscription sync broken)

See `ROLLBACK_PLAN.md` for rollback procedure.
