# CANDLER.DEV — FUTURE DEVELOPMENT READINESS

**Audit Date:** 2026-12-16  
**Purpose:** Evaluate architecture readiness for the next development cycle

---

## Architecture Readiness Assessment

### Modularity — GOOD

The codebase is well-structured with clear separation:
- `lib/` for domain logic (auth, cloud, vault, billing, agent, security)
- `app/api/` for API routes
- `components/` for UI
- `tests/` for unit tests

Each domain has its own module. Adding new features follows a clear pattern. No tight coupling between domains (e.g., Cloud doesn't import from Vault).

### Authentication Extensibility — GOOD

- Supabase Auth handles password, OAuth, and MFA
- Adding more OAuth providers requires only Supabase dashboard config + UI button
- Role-based access is scaffolded in `workspace_members` (owner/admin/member)
- MFA is extensible via Supabase's MFA API

### Encryption Architecture — GOOD (with caveat)

- AES-256-GCM with key versioning (`keyVersion: 1`) in every stored record
- Adding key V2 requires: new env var + new case in `decryptSecret()` + re-encryption migration
- Envelope encryption (KMS) is noted as a future path in code comments
- **Caveat:** Rotating `CANDLER_ENCRYPTION_KEY_V1` requires a re-encryption migration. No tooling for this exists yet.

### Database Scalability — GOOD

- Schema is normalized with foreign keys and proper indexes
- RLS policies are set-based (not row-scanning)
- `is_workspace_member()` is SECURITY DEFINER with locked search_path
- Large-scale growth may require: index optimization, read replicas (Supabase supports), or connection pooling (PgBouncer via Supabase)

### Storage Scalability — GOOD

- Cloudflare R2 is globally scalable with no egress fees
- Object keys use UUID-based paths — no hotspot risk
- Quota enforcement is server-side and plan-based
- Adding new storage tiers requires only: a new `CLOUD_PLANS` entry + Paddle price + migration

### API Extensibility — GOOD

- Next.js API routes are file-based — adding new endpoints requires only new files
- `getWorkspaceContext()` and `requireCloudActor()` are composable auth primitives
- `emitAuditEvent()` is a one-line audit hook usable from any route

### Feature Flags — NOT IMPLEMENTED

- No feature flag system is wired
- New features that need gradual rollout require code-level conditional logic or a third-party flag service
- Recommended: implement a lightweight flag system (Vercel Feature Flags, LaunchDarkly, or a database table) before the next major release cycle

### Testing Infrastructure — GOOD

- 306 unit tests with good coverage of security-critical paths
- Test runner: `tsx --test` (Node.js built-in test runner via tsx)
- No E2E test infrastructure (Playwright not set up)
- RLS integration test (`npm run test:rls`) requires live Supabase credentials

### CI/CD — NOT CONFIGURED

- No `.github/workflows/` directory found
- No automated test runs on PR
- Vercel auto-deploys on push to `main` (Vercel's built-in CI)
- **Recommended:** Add a GitHub Actions workflow to run lint, typecheck, and tests on every PR before merge

### Documentation — PARTIAL

- `README.md` exists
- `SECURITY_HARDENING_REPORT.md` from previous audit
- `docs/PRODUCTION_ENV_CHECKLIST.md` and `docs/LAUNCH_TEST_SCRIPT.md`
- `docs/audit/` created by this audit
- No API documentation
- No architectural decision records (ADRs)

### Technical Debt — LOW

- Code is clean and consistent
- No dead code or abandoned features found (except `WorkspacePlaceholder`)
- Some minified API routes (agent, search) reduce readability but are correct
- `'unsafe-inline'` CSP planned for Phase 2 nonce-based hardening

---

## Recommended Before Next Feature Cycle

### High Priority

1. **CI/CD pipeline** — GitHub Actions: `npm ci && npm run lint && npm run typecheck && npm run test && npm run build` on every PR. Prevents the TypeScript build failure that blocked production.

2. **Preview smoke test automation** — Even a simple health check (`curl /api/health`) in CI would catch configuration issues early.

3. **Feature flags** — Required before shipping incremental features to a subset of users.

### Medium Priority

4. **E2E tests (Playwright)** — Authentication lifecycle, Vault CRUD, Cloud upload, billing checkout. Manual testing is not scalable.

5. **Encryption key rotation tooling** — A script that re-encrypts all Vault data with a new key version. Required before rotating `CANDLER_ENCRYPTION_KEY_V1` can be done safely.

6. **Monitoring / alerting** — Sentry (error tracking) or Vercel Observability. Currently no production error visibility beyond Vercel logs.

7. **API rate limiting** — Global rate limiting (Vercel WAF, `@upstash/ratelimit`, or Supabase RLS-based) for auth and API endpoints.

### Low Priority

8. **Nonce-based CSP** — Eliminate `'unsafe-inline'` from `script-src` and `style-src`. Requires migrating the theme boot script to a hashed asset.

9. **Multi-user workspace UI** — Invitation system is wired; workspace member management UI is not built.

10. **Cloud Workspace editor** — The placeholder exists; building the editor is the next major feature.

11. **ADRs** — Document the key architecture decisions (why Paddle over Stripe, why scrypt for phrases, why separate HMAC keys) before institutional knowledge is lost.

---

## Readiness Score

| Dimension | Score | Notes |
|---|---|---|
| Security | 8/10 | Strong; CSP nonces + rate limiting would reach 9/10 |
| Functionality | 8/10 | Core features complete; Cloud Workspace placeholder; Agent optional |
| Reliability | 7/10 | No E2E tests, no CI/CD, no monitoring |
| Code Quality | 8/10 | Clean; some minified routes; no dead code |
| Performance | 7/10 | Not benchmarked; lazy loading used; no Lighthouse run |
| Infrastructure | 7/10 | Vercel + Supabase + R2 solid; pending env var confirmation |
| Future Readiness | 7/10 | Architecture ready; CI/CD, flags, and monitoring gaps |

**Overall: 7.4/10 — Ready for production after owner verification items are complete.**
