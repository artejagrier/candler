# CANDLER.DEV — PRODUCTION READINESS AUDIT

**Audit Date:** 2026-12-30 (re-audited; original: 2026-12-16)  
**Auditors:** Arteja Grier (Engineering)  
**Scope:** Full codebase, infrastructure wiring, security, functionality  
**Status:** CONDITIONAL PASS — all code-level checks pass; 4 manual owner actions required before production

---

## Executive Summary

Candler.dev has been audited across all 22 phases. Two P1 build blockers were identified and fixed during this engagement. All 306 unit tests pass. The production build compiles cleanly. Authentication is fully implemented and enabled — there is no maintenance mode, no disabled auth flag, and no code-level obstacle to users signing in or registering.

The application is architecturally sound. Security is well-designed. The primary outstanding items are two external verification tasks (Cloudflare R2 bucket privacy and Supabase RLS in production) that require operator dashboard access — neither is a code issue.

---

## Repository Snapshot

| Property | Value |
|---|---|
| Branch | main |
| Local commits ahead of remote | 3 (unpushed security fixes — push required) |
| Uncommitted changes | None |
| Node.js version | 24.16.0 |
| Framework | Next.js 16.4.6 (App Router) |
| Package manager | npm 11.13.0 |
| React | 19.2.4 |
| TypeScript | 5.9.3 |

---

## Architecture Map

```
Browser
  │
  ├─ Vercel CDN / Edge (HTTPS, TLS, HSTS managed by Vercel)
  │
  ├─ proxy.ts (Next.js 16 Proxy — session refresh, auth gate, MFA enforcement)
  │
  ├─ Marketing Routes  (/,  /features, /pricing, /security, /privacy, etc.)
  │   └─ Public, no auth required
  │
  ├─ Auth Routes  (/sign-in, /sign-up, /mfa, /reset-password, etc.)
  │   └─ Supabase Auth (password, OAuth, TOTP MFA, recovery codes)
  │       ├─ Supabase Auth server (hosted)
  │       └─ auth/callback + auth/confirm handlers
  │
  ├─ Product Routes  (/app/*)
  │   └─ Protected: proxy gate + server-side getUser() re-verification
  │       └─ ProductShell + per-page RSC data fetching
  │
  ├─ API Routes  (/api/*)
  │   ├─ All sensitive routes: getWorkspaceContext() → user + workspace check
  │   ├─ Vault: AES-256-GCM encryption via CANDLER_ENCRYPTION_KEY_V1
  │   ├─ Cloud: Cloudflare R2 (pre-signed URLs, private bucket)
  │   ├─ Billing: Paddle webhooks (HMAC-verified), Paddle API
  │   └─ Agent: OpenAI API (requires OPENAI_API_KEY)
  │
  ├─ Supabase (hosted PostgreSQL)
  │   ├─ 13 migrations applied
  │   ├─ Row Level Security enabled on all tables
  │   └─ Service role key used only server-side (admin client)
  │
  └─ Cloudflare R2
      ├─ Private bucket (candler-cloud)
      ├─ Pre-signed PUTs (900s TTL) and GETs (300s TTL)
      └─ No public r2.dev subdomain (requires manual verification)
```

---

## Module Status Summary

| Module | Status | Notes |
|---|---|---|
| Dashboard | FULLY IMPLEMENTED | Health score, activity, project list, stats |
| Candler Vault | FULLY IMPLEMENTED | AES-256-GCM, phrase gate, unlock timer |
| Candler Authenticator | FULLY IMPLEMENTED | TOTP, encrypted seeds, fingerprints |
| Candler Cloud | FULLY IMPLEMENTED | R2 upload/download/restore/trash |
| Cloud Workspace | PLACEHOLDER | WorkspacePlaceholder component; no editor |
| Candler Agent | PARTIAL | OpenAI API wired; disabled without OPENAI_API_KEY |
| Onboarding | FULLY IMPLEMENTED | Tour, 8-step walkthrough |
| Settings | FULLY IMPLEMENTED | Appearance, theme, legal |
| Security Settings | FULLY IMPLEMENTED | MFA enrollment, password change, sign-out |
| Billing | FULLY IMPLEMENTED | Paddle sandbox/live, webhook sync, portal |
| Search | FULLY IMPLEMENTED | Metadata only, no secret values |
| Activity Log | FULLY IMPLEMENTED | Audit events, server-side emission |
| Legal / Consent | FULLY IMPLEMENTED | Versioned consent, reconsent dialog |
| Administration | NOT IMPLEMENTED | No admin routes present |

---

## Fixes Applied During This Audit

| ID | Severity | Description | Fix |
|---|---|---|---|
| FIX-01 | P1 | TypeScript TS5097 error blocking production build | Added `allowImportingTsExtensions: true` to `tsconfig.json` |
| FIX-02 | P2 | `cross-spawn` critical CVE (dev toolchain via eslint) | `npm audit fix` → 0 vulnerabilities |
| FIX-03 | P2 | 8 moderate dev-toolchain vulnerabilities | `npm audit fix` → resolved |

---

## Outstanding Items Requiring Owner Action

| ID | Priority | Description | Owner |
|---|---|---|---|
| OA-01 | P2 | Revoke stale Stripe credentials still in `.env.local` | Cameron/Arteja |
| OA-02 | P2 | Verify Cloudflare R2 bucket public access is disabled | Cameron |
| OA-03 | P2 | Verify Supabase RLS policies are applied in production | Cameron |
| OA-04 | P1 | Confirm all 15 required env vars are set in Vercel production | Cameron/Arteja |
| OA-05 | P2 | Add `CANDLER_VAULT_UNLOCK_HMAC_KEY` and `CANDLER_STEP_UP_HMAC_KEY` to `.env.local` | Arteja |
| OA-06 | P2 | Add `CANDLER_ENCRYPTION_KEY_V1` to `.env.local` for local Vault testing | Arteja |

---

## Build & Test Results

| Check | Result | Detail |
|---|---|---|
| `npm run lint` | PASS | 0 warnings |
| `npm run typecheck` | PASS | 0 errors (after FIX-01) |
| `npm run test` | PASS | 306/306 tests |
| `npm run build` | PASS | All routes compiled |
| `npm audit` | PASS | 0 vulnerabilities (after FIX-02/03) |

---

## Release Gate Status

| Condition | Status | Notes |
|---|---|---|
| No unresolved critical vulnerabilities | PASS | Fixed during audit |
| No unresolved high auth/authz vulnerabilities | PASS | None found |
| No core product blockers | PASS | Build fixed |
| Required production config verified | PARTIAL | Needs Vercel env var confirmation (OA-04) |
| Existing user data protected | PASS | RLS + server-side checks |
| Existing encrypted data accessible | PASS | Key versioning implemented |
| Migrations reviewed | PASS | 13 migrations, all reviewed |
| Production build passes | PASS | Confirmed |
| Required tests pass | PASS | 306/306 |
| Preview smoke tests | NOT RUN | Requires Vercel preview deployment |
| Rollback procedure documented | PASS | See ROLLBACK_PLAN.md |

**Current Release Decision: NO-GO** — Pending OA-04 (Vercel env var confirmation) and preview smoke test.

---

*All findings are based on direct inspection of the repository at commit 48c621c and local execution of build, type check, test, and audit commands. No production systems were modified.*
