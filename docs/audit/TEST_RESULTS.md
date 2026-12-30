# CANDLER.DEV — TEST RESULTS

**Audit Date:** 2026-12-30 (re-verified; original: 2026-12-16)  
**Runner:** `tsx --test tests/*.test.ts`  
**Result:** 306/306 PASS, 0 FAIL

---

## Full Test Run Output

```
ℹ tests 306
ℹ suites 0
ℹ pass 306
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms ~5803ms
```

**Re-verified 2026-12-30:** Same 306/306 result. No regressions since previous audit (2026-12-16). No test files added or removed.

---

## Test Files

| File | Tests | Coverage |
|---|---|---|
| `tests/agent.test.ts` | Agent security contracts | Payload sanitization, credential rejection |
| `tests/auth-flow.test.ts` | Auth action contracts | Sign-in/sign-up schema, MFA routing |
| `tests/authenticator.test.ts` | Authenticator operations | Encrypted seed storage, fingerprint, dedup |
| `tests/billing.test.ts` | Billing entitlements | Subscription status, quota, plan mapping |
| `tests/candler-totp.test.ts` | Custom TOTP | TOTP generation, enrollment flow |
| `tests/cloud-backup-integrity.test.ts` | Cloud backup | Checksum enforcement, zero-exclusion |
| `tests/cloud-batch-security.test.ts` | Batch upload | Authorization, rate limit, quota |
| `tests/cloud-browser-files.test.ts` | File browser | Directory tree, relative paths |
| `tests/cloud-library.test.ts` | Cloud library | File list, sorting, grouping |
| `tests/cloud-restore-cancel.test.ts` | Restore cancellation | Interrupt handling, state cleanup |
| `tests/cloud-restore.test.ts` | Cloud restore | Folder reconstruction, path resolution |
| `tests/cloud-smart-backup.test.ts` | Smart backup | Ignore patterns, path sanitization |
| `tests/cloud-transfer-recovery.test.ts` | Transfer recovery | Failed upload handling |
| `tests/env-import.test.ts` | Environment import | .env parsing, type detection |
| `tests/health.test.ts` | Health score | Finding derivation, scoring algorithm |
| `tests/launch-contracts.test.ts` | Launch contracts | Critical behavioral contracts |
| `tests/legal.test.ts` | Legal consent | Versioning, reconsent detection |
| `tests/product.test.ts` | Product shell | Navigation, layout contracts |
| `tests/security-headers.test.ts` | Security headers | CSP, X-Frame-Options, all 5 headers |
| `tests/security.test.ts` | Encryption | AES-256-GCM roundtrip, key validation |
| `tests/shortcut.test.ts` | Keyboard shortcuts | Mod key detection, formatting |
| `tests/smart-import.test.ts` | Smart import | Paste parsing, project scoping |
| `tests/step-up.test.ts` | Step-up auth | Token creation, verification, expiry |
| `tests/theme.test.ts` | Theme system | Accent colors, dark/light |
| `tests/tour.test.ts` | Product tour | Step count, completion tracking |
| `tests/vault-add-secret.test.ts` | Vault CRUD | Encrypt/persist contracts |
| `tests/vault-recovery-phrase.test.ts` | Vault Phrase | scrypt hash, lockout, session |
| `tests/vault-workflow.test.ts` | Vault workflow | Reveal, copy, audit events |

---

## Key Security Test Coverage

### Encryption (`tests/security.test.ts`)
- AES-256-GCM roundtrip with correct key
- Key length validation (must decode to 32 bytes)
- Authentication tag mismatch → throws (tamper detection)
- Different nonces for each call
- Key version mismatch → throws

### Step-Up Auth (`tests/step-up.test.ts`)
- Token bound to userId
- Token expires at correct time
- Expired token rejected
- Wrong userId rejected
- Timing-safe comparison (timingSafeEqual)
- Domain prefix isolation (`step-up.` prefix)

### Vault Recovery Phrase (`tests/vault-recovery-phrase.test.ts`)
- Scrypt hash verified correctly
- Case-sensitive
- One phrase hash cannot verify another user's
- Failed attempts tracked and locked
- Unlock tokens expire at 5 minutes (server grant)
- Plaintext phrase never persisted, returned, or logged
- Vault reveal, copy, recovery codes, and authenticator seeds all require phrase verification

### Security Headers (`tests/security-headers.test.ts`)
- 5 required headers present
- CSP `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`
- CSP `script-src` includes Paddle CDN
- CSP `frame-src` includes all 4 Paddle checkout origins
- CSP `connect-src` includes both Paddle API endpoints
- Dynamic expansion: Supabase origin (HTTP + WSS)
- Dynamic expansion: R2 origin
- Error resilience: malformed env vars don't throw or inject garbage

---

## Tests Not Run (External Dependencies)

| Test | Reason | Required For Release |
|---|---|---|
| `npm run test:rls` | Requires live Supabase with two test user accounts | Yes (pre-launch) |
| E2E browser tests | No Playwright setup; no live environment | Recommended |
| Paddle sandbox checkout | Requires browser + Paddle sandbox | Recommended |
| OAuth flow | Requires configured OAuth apps | Recommended |
| Agent with live OpenAI | Requires `OPENAI_API_KEY` | Recommended |

---

## Build & Quality Results

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` | PASS — 0 warnings |
| TypeScript | `npm run typecheck` | PASS — 0 errors |
| Unit tests | `npm run test` | PASS — 306/306 |
| Production build | `npm run build` | PASS |
| Dependency audit | `npm audit` | PASS — 0 vulnerabilities |

---

## Regression from This Audit

| Change | Tests Affected | Result |
|---|---|---|
| `allowImportingTsExtensions: true` in tsconfig | All 306 | PASS (no regression) |
| `npm audit fix` (eslint + typescript-eslint upgrades) | All 306 | PASS (no regression) |
