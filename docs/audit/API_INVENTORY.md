# CANDLER.DEV — API INVENTORY

**Audit Date:** 2026-12-16  
**Total API Endpoints:** 24  
**Authentication model:** Supabase session cookies via `getWorkspaceContext()`

---

## Security Model

Every API route follows this layered security pattern:

1. **Proxy layer** — session refresh and fast gate (not sole enforcer)
2. **Route handler** — independent re-verification via `getWorkspaceContext()` or `requireCloudActor()`
3. **Database layer** — Supabase RLS (workspace_id + owner_id on all mutations)
4. **Sensitive operations** — additional step-up cookie and/or Vault Phrase required

All error responses go through `safeErrorResponse()` which returns generic messages and prevents internal detail leakage.

---

## API Endpoint Details

### `/api/health` — GET

- **Auth:** None required
- **Rate limiting:** None (Vercel CDN + Supabase limits)
- **Response:** `{ ok, services: { core, cloud, billing, agent }, encryptionConfigured }`
- **Security:** Returns boolean config status only. No env values, no credentials exposed.
- **Status:** PASS

### `/api/agent` — POST

- **Auth:** `getWorkspaceContext()` (required)
- **Input validation:** `z.object({ message: z.string().min(1).max(8000), conversationId: z.uuid().optional() })`
- **Security:** `sanitizeAgentText()` strips credentials; `assertAgentPayloadSafe()` rejects suspicious payloads; workspace-scoped conversations
- **Rate limiting:** OpenAI request (external); no internal rate limit on this endpoint
- **Status:** PASS — requires `OPENAI_API_KEY` (gracefully returns 503 without it)

### `/api/audit/observable` — POST

- **Auth:** `getWorkspaceContext()` (required)
- **Input validation:** `z.enum(["secret.copied", "authenticator.code_copied", "recovery.code_copied"]) + z.uuid()`
- **Security:** Verifies record ownership before emitting event; never reads secret values
- **Status:** PASS

### `/api/auth/step-up` — POST

- **Auth:** Supabase `getUser()` (required)
- **Input validation:** `z.object({ password: z.string().min(1).max(200) })`
- **Security:** Re-verifies password via `signInWithPassword()`, then issues HMAC-signed step-up cookie (15-min TTL)
- **Status:** PASS

### `/api/authenticator/[id]/code` — GET

- **Auth:** `getWorkspaceContext()` (required)
- **Security:** Fetches encrypted seed for `owner_id = userId`, decrypts, generates current TOTP code (never stores code)
- **Status:** PASS

### `/api/authenticator/[id]/seed` — POST

- **Auth:** `getWorkspaceContext()` + step-up cookie + Vault Phrase required
- **Input validation:** `parseJsonObject()` + phrase extraction
- **Security:** Triple-gated (session + step-up + phrase); workspace + owner filter; audit event emitted; `Cache-Control: no-store`
- **Status:** PASS

### `/api/cloud/download/[id]` — GET

- **Auth:** `requireCloudActor()` (workspace context + admin client)
- **Security:** Verifies `workspace_id + owner_id + status=backed_up + deleted_at IS NULL`; generates signed URL (300s TTL); audit event
- **Status:** PASS

### `/api/cloud/finalize` — POST

- **Auth:** `requireCloudActor()` (required)
- **Input validation:** Zod schema with file ID and checksum
- **Security:** Verifies upload authorization record ownership; validates SHA-256 checksum; marks `backed_up`
- **Status:** PASS

### `/api/cloud/finalize/batch` — POST

- **Auth:** `requireCloudActor()` (required)
- **Security:** Same as single finalize, batch variant
- **Status:** PASS

### `/api/cloud/folders` — POST/PATCH/DELETE

- **Auth:** `requireCloudActor()` (required)
- **Input validation:** Zod schema for each method
- **Security:** Workspace-scoped; `sanitizeArchivePath()` for name inputs; admin client for mutations (bypasses RLS intentionally for server writes)
- **Status:** PASS

### `/api/cloud/items/[id]` — PATCH/DELETE

- **Auth:** `requireCloudActor()` (required)
- **Security:** File/folder ownership verified before mutation; soft-delete (deleted_at timestamp)
- **Status:** PASS

### `/api/cloud/restore/folder/[id]` — POST

- **Auth:** `requireCloudActor()` (required)
- **Security:** Folder ownership verified; server-side restore with path validation
- **Status:** PASS

### `/api/cloud/trash` — POST/DELETE

- **Auth:** `requireCloudActor()` (required)
- **Security:** Soft-trash and permanent delete; permanent delete also removes R2 object
- **Status:** PASS

### `/api/cloud/upload` — POST

- **Auth:** `requireCloudActor()` (required)
- **Input validation:** `z.object({ filename, relativePath, contentType, size, checksumSha256 })` with strict `sanitizeArchivePath()`
- **Rate limiting:** 20 authorizations per minute per workspace
- **Quota:** Server-enforced upload quota check
- **Security:** Pre-signed PUT URL (900s TTL); checksum enforced at upload and finalize; path traversal prevention
- **Status:** PASS

### `/api/cloud/upload/batch-authorize` — POST

- **Auth:** `requireCloudActor()` (required)
- **Security:** Same as single upload; processes array up to plan limits
- **Status:** PASS

### `/api/notifications` — GET

- **Auth:** `getWorkspaceContext()` (required)
- **Security:** Derives notifications from metadata only (expiry timestamps, storage usage, subscription status); no secret values read
- **Response:** `Cache-Control: no-store`
- **Status:** PASS

### `/api/paddle/checkout` — POST

- **Auth:** `getWorkspaceContext()` (required)
- **Security:** Creates Paddle checkout with `customData: { workspace_id, owner_id, product_key }` for webhook correlation; price ID validated against `PADDLE_PRICE_*` env vars
- **Status:** PASS

### `/api/paddle/portal` — POST

- **Auth:** `getWorkspaceContext()` (required)
- **Security:** Looks up `paddle_customer_id` for workspace, calls Paddle API; customer ID verified against workspace
- **Status:** PASS

### `/api/paddle/webhook` — POST

- **Auth:** Paddle HMAC signature (`Paddle-Signature` header + `PADDLE_WEBHOOK_SECRET`)
- **Security:** Idempotency table (`paddle_webhook_events`) prevents duplicate provisioning; `custom_data` validated before database writes; service-role client for mutations
- **Status:** PASS

### `/api/recovery/[id]/reveal` — POST

- **Auth:** `getWorkspaceContext()` + step-up cookie + Vault Phrase required
- **Security:** Triple-gated; `workspace_id + owner_id` filter; `Cache-Control: no-store`
- **Status:** PASS

### `/api/search` — GET

- **Auth:** `getWorkspaceContext()` (required)
- **Input validation:** Query trimmed to 100 chars; LIKE metacharacters escaped
- **Security:** Returns name/title metadata only; `ciphertext`, `iv`, and secret values never selected
- **Status:** PASS

### `/api/vault/recovery-phrase` — GET/POST

- **Auth:** `getWorkspaceContext()` (required)
- **Security:** GET: returns boolean (phrase configured yes/no). POST: sets scrypt hash via service-role; plaintext never stored. Rate limited by lockout mechanism.
- **Status:** PASS

### `/api/vault/secrets/[id]/reveal` — POST

- **Auth:** `getWorkspaceContext()` + recent auth check + Vault Phrase required
- **Security:** `hasRecentAuthentication()` check (15-min step-up cookie); phrase gate; workspace + owner filter; decrypt; audit event × 2; `Cache-Control: no-store, Pragma: no-cache`; secret hidden after 15s (client contract)
- **Status:** PASS

### `/api/vault/unlock` — POST/DELETE

- **Auth:** `getWorkspaceContext()` (required) + Vault Phrase (POST)
- **Security:** POST verifies phrase, issues HMAC-signed vault-unlock cookie (5-min TTL, user-bound). DELETE clears cookie.
- **Status:** PASS

---

## Endpoints with No Authentication (By Design)

| Endpoint | Reason |
|---|---|
| `/api/health` | Operational check; returns no sensitive data |
| `/api/paddle/webhook` | Webhook from Paddle; verified by HMAC signature |

---

## Missing Features / Known Limitations

| Item | Status |
|---|---|
| Global API rate limiting | Not implemented; relies on Supabase + Vercel limits |
| Agent streaming (SSE) | Not implemented; Agent returns complete response |
| Signed URL revocation | Not implemented; TTL-based expiry (300s download, 900s upload) |
| Webhook retry handling | Idempotency table covers duplicate delivery; no explicit retry queue |
