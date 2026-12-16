# CANDLER.DEV — FEATURE STATUS

**Audit Date:** 2026-12-16  
**Classification:** Fully Implemented / Partially Implemented / Disabled / Placeholder / Not Implemented

---

## Dashboard

**Status: FULLY IMPLEMENTED**

- Workspace health score (0–100, derived from secret metadata findings)
- Storage usage vs. quota
- Recent projects list (sorted by updated_at)
- Recent activity log
- "Needs attention" findings sidebar
- Plan chip (Free/Pro/Cloud500/Cloud1TB)
- Onboarding redirect (first-time users)
- Agent CTA button

---

## Candler Vault

**Status: FULLY IMPLEMENTED**

- Create secrets (name, type, encrypted value, notes, tags, project, environment, service)
- List secrets (metadata only — no ciphertext in list query)
- Edit secret metadata and rotate value
- Delete secrets with confirmation
- Reveal secrets (triple-gated: session + step-up cookie + Vault Phrase)
- Vault lock/unlock (5-minute unlock window, HMAC-signed cookie)
- Vault Phrase setup (scrypt, one per user, lockout after failed attempts)
- Smart Import (`.env` file / paste, project scoping, duplicate detection)
- YAML import
- Password generation
- Search (metadata only)
- Health findings (expired, expiring, rotation due, orphaned, duplicate, missing counterpart)

---

## Candler Authenticator

**Status: FULLY IMPLEMENTED**

- Add TOTP account via QR code scan or manual secret
- Encrypted seed storage (AES-256-GCM, same key as Vault)
- TOTP code generation (30-second window)
- Countdown timer synchronization
- Copy code (audit event emitted)
- Reveal seed (triple-gated, same as Vault reveal)
- Edit account name and issuer
- Delete account with confirmation
- Pin/unpin accounts
- Fingerprint deduplication (HMAC, non-reversible)
- last_used_at tracking

---

## Candler Cloud

**Status: FULLY IMPLEMENTED**

- File upload (single file and batch)
- Folder upload (directory tree with relative paths)
- Folder creation
- File/folder rename
- File/folder move
- Soft trash (deleted_at) and restore
- Permanent delete (removes R2 object)
- File download (pre-signed URL, 300s TTL)
- Storage quota enforcement (Free 10GB, Pro 50GB, Cloud500 500GB, Cloud1TB 1TB)
- Project-scoped uploads
- Zero-exclusion backup policy
- Smart ignore list (`.git`, `node_modules`, build artifacts)
- Cloud restore (reconstruct folder structure from backup)
- Upload status lifecycle: uploading → verifying → backed_up / failed
- SHA-256 checksum verification at finalize
- Rate limiting: 20 authorizations per minute
- Storage usage statistics

---

## Cloud Workspace

**Status: PLACEHOLDER**

- `WorkspacePlaceholder` component renders a "coming soon" message
- No file browser, editor, or project workspace functionality implemented
- Architecture supports it (projects are linked to cloud files), but the UI is not built

---

## Candler Agent

**Status: PARTIAL — Disabled Without API Key**

- OpenAI API integration wired (`/api/agent`)
- Conversation and message persistence in `agent_conversations` + `agent_messages` tables
- Credential sanitization: `sanitizeAgentText()` + `assertAgentPayloadSafe()`
- Tool definitions for metadata queries
- System prompt restricts secret value access
- **Disabled gracefully when `OPENAI_API_KEY` is not configured** (returns 503)
- No streaming — returns complete response
- Agent UI page exists (`/app/agent`)

---

## Onboarding

**Status: FULLY IMPLEMENTED**

- 8-step product tour (`CandlerTour` component, Spotlight-based)
- Tour key: `candler-tour-v1`
- Completion stored in `user_preferences.onboarding_completed_at`
- First-time users redirected to `/app/onboarding` from dashboard
- Replay tutorial option in workspace

---

## Settings

**Status: FULLY IMPLEMENTED**

- Appearance settings (Light/Dark/System)
- Accent color picker
- Legal consent history
- Account information

---

## Security Settings

**Status: FULLY IMPLEMENTED**

- MFA enrollment (TOTP)
- MFA unenrollment
- Recovery code generation and display
- Password change
- Sign out (current session)
- Sign out all sessions

---

## Billing

**Status: FULLY IMPLEMENTED (Paddle Sandbox)**

- Pricing page with 4 tiers (Free, Pro $18, Cloud500 $29, Cloud1TB $39)
- Paddle overlay checkout
- Paddle customer portal (payment method, cancel, billing history)
- Webhook sync: subscription events → `subscriptions` table
- Idempotency table: `paddle_webhook_events`
- Entitlement enforcement: storage quota, Pro features
- Scheduled change tracking (pending cancel/pause)
- Trial period support
- **Currently in sandbox mode locally** — requires live Paddle products for production

---

## Search

**Status: FULLY IMPLEMENTED**

- Full-text search across: projects, secrets (name only), services, cloud files, cloud folders, agent conversations
- Metadata only — secret values never returned
- Results scoped to authenticated user's workspace
- Keyboard shortcut (⌘K / Ctrl+K)

---

## Activity / Audit Log

**Status: FULLY IMPLEMENTED**

- Server-side emission for all sensitive operations
- Event types: secret.revealed, secret.copied, cloud.downloaded, agent.analysis, billing.subscription_changed, authenticator.seed_revealed, vault_recovery_phrase events
- Workspace-scoped SELECT for authenticated users
- Write via service-role only

---

## Legal / Consent

**Status: FULLY IMPLEMENTED**

- Versioned Terms of Service, Privacy Policy, Acceptable Use Policy
- Consent recorded on sign-up and OAuth callback
- Reconsent dialog on version change
- Legal pages: /terms, /privacy, /refund, /acceptable-use, /security

---

## Administration

**Status: NOT IMPLEMENTED**

- No `/admin` or `/app/admin` routes
- No admin-only API endpoints
- No user management UI
- Service-role operations are code-level only (webhooks, invitations)

---

## Notifications

**Status: PARTIALLY IMPLEMENTED**

- `/api/notifications` returns live-computed workspace notifications (expiring secrets, storage warnings, billing issues)
- UI `NotificationsMenu` component renders them
- **No persistent notification store** — computed fresh on each request
- **No push notifications or email notifications**

---

## Projects

**Status: FULLY IMPLEMENTED**

- Create project with name and slug
- Project detail page (environments, services, secrets, cloud files)
- Delete project
- Dynamic project nav (Vault, Cloud, Agent, Activity filtered to project)

---

## Invitations

**Status: PARTIALLY IMPLEMENTED**

- Invitation page and form exist (`/invitation`)
- `invitationAction()` in auth actions
- Invitation email sent via Supabase Auth invite
- **Multi-user workspace UI not implemented** — workspace settings show no member management beyond the owner
