# CANDLER.DEV — TONIGHT LAUNCH CHECKLIST

**Prepared:** 2026-12-30  
**Auditor:** Arteja Grier  
**Purpose:** Live execution gate for tonight's production deployment of candler.dev

---

## Status Legend

| Symbol | Meaning |
|---|---|
| ✅ PASS | Verified passing in this session |
| ❌ FAIL | Failing — must fix before launch |
| ⚠️ MANUAL | Requires owner/operator dashboard action |
| 🔄 DEFERRED | Non-blocking; scheduled for post-launch |

---

## Code Gate (All items verified in this session — 2026-12-30)

| Check | Command | Result |
|---|---|---|
| TypeScript errors | `npm run typecheck` | ✅ PASS — 0 errors |
| ESLint errors | `npm run lint` | ✅ PASS — 0 warnings |
| Unit tests | `npm run test` | ✅ PASS — 306/306 |
| Production build | `npm run build` | ✅ PASS — clean |
| Dependency audit | `npm audit` | ✅ PASS — 0 vulnerabilities |
| Uncommitted changes | `git status` | ✅ PASS — working tree clean |
| Branch | `git branch` | ✅ main |

> **Note:** 3 commits are ahead of `origin/main`. These must be pushed before Vercel can deploy them.  
> Run: `git push origin main`

---

## Security Gate

| Check | Status | Evidence |
|---|---|---|
| Next.js RCE (F-01) | ✅ PASS | Next.js 16.4.6 — patched |
| Encryption key separation (F-02) | ✅ PASS | 3 independent env vars |
| Stale Stripe credentials in source | ✅ PASS | No Stripe imports in production code |
| Stale Stripe credentials in .env.local | ⚠️ MANUAL | OA-01: Owner must revoke from Stripe dashboard |
| Cloudflare R2 bucket private | ⚠️ MANUAL | OA-02: Verify in Cloudflare dashboard |
| Supabase RLS active in production | ⚠️ MANUAL | OA-03: Verify via SQL queries in DATABASE_AUDIT.md |
| All 13 migrations applied | ⚠️ MANUAL | Verify in Supabase dashboard migration history |
| Security headers (CSP, HSTS, etc.) | ✅ PASS | 16 header tests pass |
| Auth cannot be bypassed | ✅ PASS | proxy.ts + server-side re-verification |
| Cross-user data isolation | ✅ PASS | workspace_id + owner_id on all queries |
| Secret reveal triple-gate | ✅ PASS | session + step-up + Vault Phrase |
| AES-256-GCM encryption | ✅ PASS | Encryption tests pass |
| HMAC token signing | ✅ PASS | Timing-safe comparison, domain prefixes |
| Agent credential boundaries | ✅ PASS | sanitizeAgentText + assertAgentPayloadSafe |
| Input validation (zod) | ✅ PASS | All API routes use zod.parse() |
| SQL injection prevention | ✅ PASS | Supabase PostgREST parameterized queries |
| Path traversal prevention | ✅ PASS | sanitizeArchivePath() |
| Open redirect prevention | ✅ PASS | safeNextPath() with multi-layer checks |
| Webhook signature verification | ✅ PASS | Paddle HMAC verified before DB mutations |

---

## Infrastructure Gate

| Check | Owner | Status |
|---|---|---|
| Push 3 unpushed commits to GitHub | Arteja | ⚠️ Required before Vercel can build |
| Vercel project linked to GitHub repo | Cameron | ⚠️ MANUAL — verify in Vercel dashboard |
| All 15 production env vars set in Vercel | Cameron/Arteja | ⚠️ MANUAL — OA-04; see DEPLOYMENT_CHECKLIST.md |
| `NEXT_PUBLIC_SITE_URL=https://candler.dev` for production | Cameron | ⚠️ MANUAL |
| Paddle live token (not sandbox) for production | Cameron | ⚠️ MANUAL |
| candler.dev DNS pointing to Vercel | Cameron | ⚠️ MANUAL — verify in Vercel domain settings |
| HTTPS certificate valid | Cameron | ⚠️ MANUAL — Vercel manages automatically |
| Paddle webhook registered: `https://candler.dev/api/paddle/webhook` | Cameron | ⚠️ MANUAL — verify in Paddle dashboard |
| Supabase auth redirect URLs include `https://candler.dev/**` | Cameron | ⚠️ MANUAL |

---

## Feature Readiness Gate

| Feature | Status | Public-Facing |
|---|---|---|
| Homepage / marketing | ✅ PASS | YES |
| Sign-up | ✅ PASS | YES |
| Sign-in | ✅ PASS | YES |
| Email verification | ✅ PASS | YES |
| Password reset | ✅ PASS | YES |
| MFA (TOTP) | ✅ PASS | YES |
| Dashboard | ✅ PASS | YES (authenticated) |
| Candler Vault | ✅ PASS | YES (authenticated) |
| Candler Authenticator | ✅ PASS | YES (authenticated) |
| Candler Cloud | ✅ PASS | YES (authenticated) |
| Candler Agent | ✅ PASS (requires OPENAI_API_KEY) | YES (authenticated, optional) |
| Billing (Paddle) | ✅ PASS | YES (authenticated) |
| Settings | ✅ PASS | YES (authenticated) |
| Legal pages | ✅ PASS | YES |
| Cloud Workspace | 🔄 DEFERRED | Placeholder visible; no editor |

---

## Pre-Deployment Steps (In Order)

1. **[Arteja]** `git push origin main` — sync 3 unpushed commits to GitHub
2. **[Cameron]** Verify Cloudflare R2 bucket `candler-cloud` — public r2.dev subdomain DISABLED (OA-02)
3. **[Cameron]** Run Supabase RLS verification SQL from DATABASE_AUDIT.md against production DB (OA-03)
4. **[Cameron]** Verify all 15 required env vars set in Vercel Production environment (OA-04)
5. **[Cameron]** Trigger Vercel preview deployment from main branch
6. **[Arteja + Cameron]** Run preview smoke test (see DEPLOYMENT_CHECKLIST.md)
7. **[Cameron]** Revoke stale Stripe API key from Stripe dashboard (OA-01) — can be done concurrently

---

## Production Deployment Steps

1. **[Both]** Confirm all Pre-Deployment Steps complete
2. **[Cameron]** Approve production deployment in Vercel
3. **[Arteja]** Monitor deployment build log in Vercel
4. **[Arteja]** Verify `https://candler.dev` loads over HTTPS
5. **[Arteja]** Verify `/api/health` returns 200
6. **[Arteja]** Register test account; verify email verification received
7. **[Arteja]** Log in with test account; verify dashboard loads
8. **[Arteja]** Create a Vault secret; verify it saves and can be revealed
9. **[Arteja]** Upload a test file to Cloud; verify it appears in the file list
10. **[Arteja]** Log out; verify redirect to sign-in
11. **[Arteja]** Check Vercel runtime logs for errors
12. **[Both]** Confirm: existing user data accessible (ask Cameron to log in and check)

---

## Post-Launch Monitoring (First 24h)

- [ ] Check Vercel runtime logs every 2 hours
- [ ] Check Supabase database logs for errors
- [ ] Check Paddle dashboard for webhook delivery status
- [ ] Verify no unauthorized access patterns in audit_events table
- [ ] Confirm existing users can access their Vault entries

---

## Rollback Trigger

If any of these occur after launch, initiate rollback immediately:

- Authentication broken for existing users
- Vault entries cannot be decrypted
- Cross-user data visible
- Critical errors in Vercel logs affecting > 5% of requests

**Rollback procedure:** See `ROLLBACK_PLAN.md`

---

## Final Authorization

Production deployment to `candler.dev` requires explicit sign-off from:

| Person | Role | Approval |
|---|---|---|
| Arteja Grier | Engineering | ☐ |
| Cameron Carter | Owner | ☐ |

**Do not deploy to production without both signatures.**
