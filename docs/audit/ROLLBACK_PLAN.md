# CANDLER.DEV — ROLLBACK PLAN

**Last Updated:** 2026-12-16

---

## Rollback Decision Matrix

| Condition | Action |
|---|---|
| Authentication broken (users cannot log in) | Immediate rollback |
| Existing Vault entries cannot be decrypted | Immediate rollback + encryption key audit |
| Critical runtime errors affecting all users | Immediate rollback |
| Data leakage across users | Immediate rollback + security incident response |
| Paddle webhooks failing | Rollback or hotfix within 1 hour |
| Non-critical bug affecting subset of users | Hotfix preferred over rollback |
| Performance degradation only | Monitor; rollback if P99 > 10x baseline |

---

## Rollback Procedure

### Option 1 — Vercel Instant Rollback (Preferred)

Vercel retains previous successful deployments.

1. Log in to Vercel dashboard → Candler project → Deployments
2. Find the last known-good deployment
3. Click the deployment → "Promote to Production"
4. Wait for the promotion to complete (~30s)
5. Verify `https://candler.dev` serves the previous version
6. Verify authentication works with a test account

**Time to rollback: ~1 minute**

### Option 2 — Git Revert + Redeploy

If the previous Vercel deployment is not available:

```bash
# Identify the last good commit
git log --oneline -10

# Create a revert commit (do NOT use git reset --hard on main)
git revert <bad-commit-hash> --no-edit
git push origin main
```

Vercel will automatically build and deploy the revert commit.

**Time to rollback: ~3-5 minutes (build time)**

### Option 3 — Environment Variable Rollback

If the issue is a misconfigured environment variable (not a code change):

1. Vercel dashboard → Project → Settings → Environment Variables
2. Update the affected variable to its previous value
3. Trigger a redeployment: Vercel dashboard → Deployments → Redeploy latest

---

## Encryption Key Rollback

**WARNING: DO NOT ROTATE `CANDLER_ENCRYPTION_KEY_V1` without a migration plan.**

If `CANDLER_ENCRYPTION_KEY_V1` was accidentally changed:
- All existing Vault entries, Authenticator seeds, and Recovery codes will fail to decrypt
- **There is no automatic recovery** — existing ciphertext cannot be decrypted with a different key
- Contact Arteja Grier immediately
- Do not change the key again until all affected data is accounted for

If the encryption key was accidentally exposed:
1. Do NOT rotate immediately without a migration plan
2. Document all existing encrypted records
3. Build a re-encryption migration (decrypt with old key, encrypt with new key)
4. Run the migration in a maintenance window
5. Rotate the key

---

## HMAC Key Rollback

If `CANDLER_VAULT_UNLOCK_HMAC_KEY` or `CANDLER_STEP_UP_HMAC_KEY` are accidentally changed:
- Active step-up and vault-unlock sessions will be invalidated (users prompted to re-authenticate)
- **No data loss** — these keys only sign session tokens, not data at rest
- Rotating these keys is safe if users can tolerate re-authentication

---

## Database Rollback

Supabase migrations are **additive and not automatically reversible**.

If a migration must be undone:
1. Write a down-migration (reverse the schema change manually)
2. Apply it via the Supabase SQL editor or `supabase db push`
3. Verify no data was lost

The 13 migrations in this release are all additive (no drops). Rolling back to a previous commit does not automatically undo applied migrations.

---

## Communication

If a rollback is initiated:
1. Notify Cameron Carter immediately
2. Document the trigger condition and time
3. Record which deployment was rolled back to
4. Post a brief status in the team channel
5. Write a postmortem within 24 hours

---

## Contacts

| Role | Person | Action |
|---|---|---|
| Engineering | Arteja Grier | Code rollback, hotfix |
| Owner / Product | Cameron Carter | Rollback approval, communication |
| Supabase | dashboard.supabase.com | DB changes, auth config |
| Vercel | vercel.com/dashboard | Deployment promotion |
| Cloudflare | dash.cloudflare.com | R2 bucket emergency changes |
| Paddle | vendors.paddle.com | Billing emergency pause |
