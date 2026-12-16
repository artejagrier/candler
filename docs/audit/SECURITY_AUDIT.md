# CANDLER.DEV — SECURITY AUDIT

**Audit Date:** 2026-12-16  
**Standard:** OWASP Top 10, OWASP API Security Top 10  
**Method:** Manual code review + automated vulnerability scanning  
**Production systems modified:** None

---

## Previous Finding Revalidation

| ID | Finding | Previous Status | Current Status | Evidence |
|---|---|---|---|---|
| F-01 | Next.js RCE (GHSA-2464-fhr4-w9xw) | FIXED | PASS | `next@16.4.6` installed; `npm audit` shows 0 critical |
| F-02 | Encryption key separation | FIXED | PASS | Three independent keys: `CANDLER_ENCRYPTION_KEY_V1`, `CANDLER_VAULT_UNLOCK_HMAC_KEY`, `CANDLER_STEP_UP_HMAC_KEY` — each reads a different env var, throws if absent |
| F-03 | Stale Stripe credentials | PARTIAL | PARTIAL | Codebase: no Stripe imports found; `lib/billing/paddle.ts` uses Paddle only. `.env.local` STILL contains `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_CANDLER_PRO`. Requires owner revocation. |
| F-04 | Cloudflare R2 bucket privacy | NOT VERIFIED | NOT VERIFIED | Code design confirms private-bucket intent (server-only storage module, pre-signed URLs only). Cannot verify bucket settings without Cloudflare dashboard access. |
| F-05 | Supabase RLS policies | NOT VERIFIED | NOT VERIFIED | 13 migrations reviewed; policies are correct in source. Cannot verify production DB state without dashboard access. |
| F-06 | HMAC key reuse (medium) | OPEN | FIXED | Previous audit noted single key for three contexts. This was resolved in commit 48c621c: separate `CANDLER_VAULT_UNLOCK_HMAC_KEY` and `CANDLER_STEP_UP_HMAC_KEY` env vars, both validated in `lib/env-validation.ts`. |
| F-07 | Dev-toolchain vulnerabilities (moderate) | OPEN | FIXED | `npm audit fix` resolved all 9 vulnerabilities (1 critical, 8 moderate) in this audit. |

---

## OWASP Top 10 Assessment

### A01 — Broken Access Control

**Status: PASS**

- All product routes protected by proxy (`proxy.ts`) + server-side `getWorkspaceContext()`.
- Every API route independently re-checks authentication — the proxy is a fast gate, not the sole enforcer.
- Vault secret reveal: workspace check + `owner_id = context.userId` filter + recent-auth check + Vault Phrase gate.
- Cloud download: `eq("workspace_id", context.workspaceId).eq("owner_id", context.userId)` before generating signed URL.
- Search: returns only metadata (`name`, `original_filename`); never `ciphertext`, `iv`, or `auth_tag`.
- Agent: workspace-scoped conversations; `sanitizeAgentText()` and `assertAgentPayloadSafe()` prevent credential leakage through the LLM boundary.
- `requireWorkspaceAccess()` and `requireProjectAccess()` enforce workspace membership on all mutations.

**Finding:** None.

### A02 — Cryptographic Failures

**Status: PASS**

- AES-256-GCM with 12-byte random nonces (`randomBytes(12)`), authentication tag stored and verified.
- Encryption key is 32 bytes, validated at call time, never read on the client (`import "server-only"` in encryption.ts).
- Key versioning (`keyVersion: 1`) in every stored ciphertext; version mismatch throws before decryption attempt.
- Vault Phrase: scrypt KDF (`N=16384, r=8, p=1`), random 32-char salt, hash stored as 64-char hex; plaintext never persisted.
- Vault Phrase lockout: failed attempts tracked, `locked_until` enforced server-side.
- HMAC-SHA256 for session tokens, timing-safe comparison (`timingSafeEqual`), domain prefixes (`vault-unlock.`, `step-up.`).
- MFA recovery codes: salted scrypt hashes (migration 0001).
- HTTPS enforced at Vercel platform level; `upgrade-insecure-requests` in CSP.

**Finding:** `'unsafe-inline'` in CSP `script-src` and `style-src` (noted in previous audit; planned Phase 2 hardening via nonces).

### A03 — Injection

**Status: PASS**

- All database queries use Supabase PostgREST client (parameterized by design).
- Input validation via `zod` schemas on every API route with `.parse()` or `.safeParse()`.
- File path sanitization: `sanitizeArchivePath()` in `lib/cloud/restore-paths.ts`.
- Search term: `term.replaceAll("%","\\%").replaceAll("_","\\_")` before ILIKE.
- Agent input: `sanitizeAgentText()` strips known credential patterns; `assertAgentPayloadSafe()` rejects payloads containing credential-shaped strings.
- No raw SQL queries found in application code.

**Finding:** None.

### A04 — Insecure Design

**Status: PASS**

- Vault secrets: no plaintext column in DB schema (enforced by migration 0003 comment).
- Cloud files: upload authorized via server-generated pre-signed URL with checksum enforcement.
- Billing: webhook signature verified before any database mutation; idempotency table (`paddle_webhook_events`) prevents replay.
- Password reset: Supabase-managed OTP flow; no account enumeration in error messages (`"Invalid email or password."`).

**Finding:** None.

### A05 — Security Misconfiguration

**Status: PASS (with pending verification)**

- Security headers: X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy strict-origin-when-cross-origin, Permissions-Policy, full CSP.
- `Cache-Control: no-store` on all sensitive responses (reveal endpoints, health).
- `server-only` imports in all modules handling credentials or keys.
- R2 bucket design: private (pending Cloudflare dashboard verification — OA-02).
- Supabase RLS: enabled in migrations (pending production verification — OA-03).

**Finding:** R2 bucket privacy and Supabase RLS require external verification.

### A06 — Vulnerable and Outdated Components

**Status: PASS**

- `npm audit` after `npm audit fix`: **0 vulnerabilities** (down from 9 — 1 critical, 8 moderate).
- Next.js 16.4.6 — patched for GHSA-2464-fhr4-w9xw.
- All devDependency vulnerabilities resolved.

**Finding:** None.

### A07 — Identification and Authentication Failures

**Status: PASS**

- `supabase.auth.getUser()` used (not `getSession()`) — revalidates token with Supabase server.
- MFA enforced by proxy before any workspace route.
- Recovery codes: scrypt-hashed, one-time use, consumed atomically.
- Password reset: OTP link, not password-in-URL.
- Session cookies managed by `@supabase/ssr`.
- Step-up cookie required for Vault reveals (15-minute TTL, HMAC-signed, user-bound).
- Vault Phrase gate provides a second independent factor for secret reveals.

**Finding:** None.

### A08 — Software and Data Integrity Failures

**Status: PASS**

- Paddle webhook: `paddle.webhooks.unmarshal(raw, secret, signature)` verifies HMAC before processing.
- Cloud uploads: SHA-256 checksum required at upload; server verifies before marking `backed_up`.
- No `eval()`, no `dangerouslySetInnerHTML` in application code (checked via code review).

**Finding:** None.

### A09 — Security Logging and Monitoring Failures

**Status: PASS**

- `emitAuditEvent()` called on: secret reveal, secret copy, cloud download, agent analysis, billing changes, authenticator seed reveal.
- Audit events: workspace-scoped, written via service-role client, authenticated clients can only SELECT their own rows.
- `safeErrorResponse()` strips internal details before returning to the client.
- `lib/security/redaction.ts` ensures error messages never echo ciphertext or stack traces.

**Finding:** Audit events are written to Supabase but no real-time monitoring/alerting is wired (e.g., no Sentry, no log drain). Recommended for future development.

### A10 — Server-Side Request Forgery

**Status: PASS**

- No server-side HTTP requests to user-supplied URLs.
- OAuth callback validates origin via `publicOriginFromRequest()`.
- Open-redirect protection in `safeNextPath()`: validates leading `/`, rejects `//`, `://`, `\`, null bytes, and URL-encoded variants.

**Finding:** None.

---

## OWASP API Security Top 10 Assessment

| Risk | Status | Evidence |
|---|---|---|
| API1 — Broken Object Level Authorization | PASS | All queries include `eq("workspace_id", ...).eq("owner_id", ...)` |
| API2 — Broken Auth | PASS | `getWorkspaceContext()` on every route; `getUser()` not `getSession()` |
| API3 — Broken Object Property Level Auth | PASS | Vault list never selects `ciphertext`/`iv`/`auth_tag` |
| API4 — Unrestricted Resource Consumption | PARTIAL | Upload rate-limited (20/min); no global API rate limiting. Supabase-level limits apply. |
| API5 — Broken Function Level Auth | PASS | No unauthenticated mutation endpoints found |
| API6 — Unrestricted Access to Sensitive Business Flows | PASS | Webhook: idempotency table; upload: authorized per-file |
| API7 — SSRF | PASS | No user-URL-to-fetch pattern found |
| API8 — Security Misconfiguration | PASS | See A05 above |
| API9 — Improper Inventory Management | PASS | All routes verified in build output |
| API10 — Unsafe Consumption of APIs | PASS | Paddle webhook verified; OpenAI response sanitized |

---

## Tenant Isolation Assessment

User A cannot access User B's resources because:
1. `getWorkspaceContext()` resolves `workspaceId` from the authenticated user's membership — cannot be overridden by request parameters.
2. All queries add `eq("workspace_id", context.workspaceId)` and `eq("owner_id", context.userId)`.
3. RLS enforces this at the database layer (pending production verification).
4. Object keys in R2 are `{userId}/{workspaceId}/{fileId}` — not guessable from another user's session, and the bucket is private.

---

## Credential Exposure Assessment

| Location | Stripe Keys | Encryption Keys | Paddle Keys | R2 Keys | Supabase Keys |
|---|---|---|---|---|---|
| `package.json` / source files | None | None | None | None | None |
| Client bundles (NEXT_PUBLIC_*) | None | None | Client token only | None | URL + publishable only |
| `.env.local` | **PRESENT (stale)** | MISSING | Absent | Absent | Present |
| `git log` (checked) | Not in commits | Not in commits | Not in commits | Not in commits | Not in commits |

**Action Required (OA-01):** Owner must revoke `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` via the Stripe dashboard. These are no longer used by the application but represent an active credential exposure risk if the developer machine is compromised.

---

## Findings Classification

| ID | Severity | Title | Status |
|---|---|---|---|
| SEC-01 | CRITICAL (resolved) | cross-spawn command injection in dev toolchain | FIXED |
| SEC-02 | HIGH (resolved) | HMAC key reuse across three security domains | FIXED |
| SEC-03 | HIGH (resolved) | Next.js RCE GHSA-2464-fhr4-w9xw | FIXED (prev. audit) |
| SEC-04 | MEDIUM | R2 bucket privacy unverified | OPEN — requires owner |
| SEC-05 | MEDIUM | Supabase RLS unverified in production | OPEN — requires owner |
| SEC-06 | MEDIUM | Stale Stripe credentials in `.env.local` | OPEN — requires owner |
| SEC-07 | LOW | `'unsafe-inline'` in CSP | ACKNOWLEDGED — Phase 2 |
| SEC-08 | LOW | No real-time monitoring/alerting | ACKNOWLEDGED — future |
| SEC-09 | INFO | No global API rate limiting (Supabase limits apply) | ACKNOWLEDGED |

---

*No production systems were accessed, modified, or tested during this audit.*  
*All conclusions are based on code-level analysis and local execution.*
