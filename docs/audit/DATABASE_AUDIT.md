# CANDLER.DEV — DATABASE AUDIT

**Audit Date:** 2026-12-16  
**Database:** Supabase (hosted PostgreSQL)  
**Migrations reviewed:** 13 (0001–0013)  
**Live DB state:** NOT VERIFIED (requires Supabase dashboard access)

---

## Migration History

| Migration | Date | Description | Status |
|---|---|---|---|
| 0001 | 2026-07-24 | MFA recovery codes (`auth_recovery_codes`) | REVIEWED |
| 0002 | 2026-09-06 | Contact messages (`contact_messages`) | REVIEWED |
| 0003 | 2026-09-01 | Product tables reset (workspaces, secrets, cloud, etc.) | REVIEWED |
| 0004 | 2026-09-01 | Launch hardening (user_preferences, upload_authorizations, etc.) | REVIEWED |
| 0005 | 2026-09-01 | Cloud write lockdown (file/folder RLS policies) | REVIEWED |
| 0006 | 2026-09-12 | Workspace INSERT policy split | REVIEWED |
| 0007 | 2026-09-12 | Workspace SELECT fix for INSERT RETURNING | REVIEWED |
| 0008 | 2026-09-14 | Pro cloud plan addition | REVIEWED |
| 0009 | 2026-09-14 | Authenticator sync columns (fingerprint, pinned, last_used_at) | REVIEWED |
| 0010 | 2026-09-16 | Legal consents table | REVIEWED |
| 0011 | 2026-09-16 | Paddle billing migration (rename Stripe columns) | REVIEWED |
| 0012 | 2026-09-16 | Paddle scheduled changes columns | REVIEWED |
| 0013 | 2026-09-17 | Vault recovery phrase table | REVIEWED |

---

## Table Inventory

| Table | RLS | Description |
|---|---|---|
| `workspaces` | Enabled | Workspace per user; owner_id = auth.uid() |
| `workspace_members` | Enabled | Membership roles (owner/admin/member) |
| `projects` | Enabled | Projects within workspaces |
| `environments` | Enabled | Dev/Preview/Production/Custom per project |
| `services` | Enabled | Service integrations per project |
| `secrets` | Enabled | AES-256-GCM encrypted credentials |
| `authenticator_entries` | Enabled | AES-256-GCM encrypted TOTP seeds |
| `recovery_code_sets` | Enabled | AES-256-GCM encrypted recovery codes |
| `cloud_folders` | Enabled | Virtual folder hierarchy |
| `cloud_files` | Enabled | File metadata and R2 object references |
| `cloud_upload_authorizations` | Enabled | Pre-signed upload tokens (server-side only) |
| `user_preferences` | Enabled | Onboarding completion, settings |
| `auth_recovery_codes` | Enabled | Scrypt-hashed MFA recovery codes |
| `contact_messages` | Enabled | Public contact form submissions |
| `audit_events` | Enabled | Immutable audit trail |
| `subscriptions` | Enabled | Paddle subscription state |
| `paddle_webhook_events` | Enabled | Idempotency for Paddle webhook processing |
| `legal_consents` | Enabled | Versioned consent records |
| `vault_recovery_phrases` | Enabled | Scrypt-hashed vault phrase (service-role only) |
| `agent_conversations` | Enabled | AI conversation records |
| `agent_messages` | Enabled | Per-conversation messages (safe_content only) |

---

## RLS Policy Review (from migrations)

### `workspaces`
- SELECT: `is_workspace_member(id) OR owner_id = auth.uid()`
- INSERT: `owner_id = auth.uid()`
- UPDATE: `is_workspace_member(id) AND owner_id = auth.uid()`
- DELETE: `owner_id = auth.uid()`

### `workspace_members`
- SELECT: `is_workspace_member(workspace_id)`
- INSERT: `is_workspace_member(workspace_id) AND workspace owner check`
- DELETE: `workspace owner check`

### `secrets`
- ALL: `is_workspace_member(workspace_id) AND owner_id = auth.uid()`
- **Ciphertext never selected in list queries** (only id, name, metadata)

### `authenticator_entries`
- ALL: `is_workspace_member(workspace_id) AND owner_id = auth.uid()`

### `recovery_code_sets`
- ALL: `is_workspace_member(workspace_id) AND owner_id = auth.uid()`

### `cloud_files`
- SELECT: `is_workspace_member(workspace_id) AND owner_id = auth.uid()`
- **No INSERT/UPDATE/DELETE for authenticated role** (server-side only via service-role)

### `cloud_folders`
- SELECT: `is_workspace_member(workspace_id) AND owner_id = auth.uid()`
- **No INSERT/UPDATE/DELETE for authenticated role** (server-side only)

### `cloud_upload_authorizations`
- **No authenticated policy** — service-role only

### `vault_recovery_phrases`
- `REVOKE ALL FROM anon, authenticated, public` — service-role only

### `audit_events`
- SELECT: `is_workspace_member(workspace_id)`
- INSERT: service-role only

### `subscriptions`
- SELECT: `is_workspace_member(workspace_id) OR owner_id = auth.uid()`
- INSERT/UPDATE/DELETE: service-role only (Paddle webhook)

### `legal_consents`
- SELECT: `user_id = auth.uid()`
- INSERT: service-role only

### `contact_messages`
- INSERT: anyone (public contact form)
- SELECT: service-role only

---

## `is_workspace_member()` Function

```sql
-- From migration 0003
CREATE FUNCTION public.is_workspace_member(wid uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''  -- prevents search-path injection
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = wid AND user_id = auth.uid()
  )
$$;
```

- `SECURITY DEFINER`: runs with elevated privileges to query `workspace_members`
- `SET search_path = ''`: prevents schema injection attacks
- Used in every RLS policy to centralize membership checks

---

## Cross-User Isolation Assessment

A user cannot access another user's data because:

1. `is_workspace_member()` returns false for other users' workspaces
2. `owner_id = auth.uid()` secondary check on sensitive tables
3. `cloud_upload_authorizations` and `vault_recovery_phrases` have no authenticated read policy
4. Service-role mutations in Cloud and Billing routes use `admin.from("cloud_files").eq("workspace_id", context.workspaceId).eq("owner_id", context.userId)` before any update
5. All server-side queries resolve `workspaceId` from the authenticated user's membership

---

## Verification Queries for Production

Run these in the Supabase SQL Editor to verify live state:

```sql
-- 1. RLS enabled on all tables
SELECT tablename, rowsecurity
FROM pg_tables WHERE schemaname = 'public'
ORDER BY tablename;
-- Expected: rowsecurity = true for every row

-- 2. Migration count
SELECT COUNT(*) FROM supabase_migrations.schema_migrations;
-- Expected: 13 or more

-- 3. is_workspace_member is SECURITY DEFINER with locked search_path
SELECT proname, prosecdef, proconfig
FROM pg_proc p JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public' AND p.proname = 'is_workspace_member';
-- Expected: prosecdef=true, proconfig contains 'search_path='

-- 4. vault_recovery_phrases: no anon/authenticated grants
SELECT grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema='public' AND table_name='vault_recovery_phrases'
ORDER BY grantee;
-- Expected: service_role only

-- 5. cloud_files: SELECT-only for authenticated
SELECT policyname, cmd FROM pg_policies
WHERE schemaname='public' AND tablename='cloud_files'
  AND roles @> ARRAY['authenticated']::name[]
ORDER BY cmd;
-- Expected: exactly one row with cmd='SELECT'
```

---

## Schema Drift Detection

No schema drift is expected. All 13 migrations are additive (no drops of existing columns on live tables). The only potential gap is if Supabase was not updated when migration 0013 was written (vault_recovery_phrases). Verify with:

```sql
SELECT migration_name FROM supabase_migrations.schema_migrations
ORDER BY migration_name;
```

If 0013 is missing, apply it manually or via `supabase db push`.

---

## Outstanding

- Live RLS verification: **REQUIRED (OA-03)** — cannot confirm production DB state from code alone
- Migration count verification: **REQUIRED (OA-03)** — confirm all 13 migrations applied
