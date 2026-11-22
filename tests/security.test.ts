import assert from "node:assert/strict";
import test from "node:test";
import { encryptSecret, decryptSecret } from "../lib/security/encryption";
import { createVaultUnlockToken, verifyVaultUnlockToken } from "../lib/security/vault-unlock";
import { createStepUpToken, verifyStepUpToken } from "../lib/security/step-up";
import { getProjectSecretsMetadata } from "../lib/agent/context";
import { redactSensitive } from "../lib/security/redaction";

process.env.CANDLER_ENCRYPTION_KEY_V1 = Buffer.alloc(32, 7).toString("base64");
process.env.CANDLER_VAULT_UNLOCK_HMAC_KEY = Buffer.alloc(32, 5).toString("base64");
process.env.CANDLER_STEP_UP_HMAC_KEY = Buffer.alloc(32, 6).toString("base64");

test("AES-256-GCM round trips and uses unique nonces", () => {
  const a = encryptSecret("sk_live_never_log");
  const b = encryptSecret("sk_live_never_log");
  assert.notEqual(a.ciphertext, "sk_live_never_log");
  assert.notEqual(a.iv, b.iv);
  assert.equal(decryptSecret(a), "sk_live_never_log");
});

test("tampered ciphertext fails authentication", () => {
  const value = encryptSecret("sensitive");
  value.ciphertext = Buffer.from("tampered").toString("base64");
  assert.throws(() => decryptSecret(value));
});

test("Agent metadata excludes every secret-bearing field", () => {
  const raw = {
    id: "1",
    name: "STRIPE_SECRET_KEY",
    service: "Stripe",
    environment: "Production",
    createdAt: "2026-01-01",
    expiresAt: null,
    rotationDueAt: null,
    ciphertext: "cipher",
    iv: "nonce",
    authTag: "tag",
    value: "sk_test_CANDLER_DO_NOT_LEAK_123",
  };
  const metadata = getProjectSecretsMetadata([raw])[0];
  const serialized = JSON.stringify(metadata);
  assert.equal(serialized.includes("sk_test_CANDLER_DO_NOT_LEAK_123"), false);
  assert.equal(serialized.includes("cipher"), false);
  assert.deepEqual(Object.keys(metadata).sort(), ["createdAt", "environment", "exists", "expirationStatus", "id", "name", "rotationStatus", "service"].sort());
});

test("logging payloads redact nested credentials", () => {
  assert.deepEqual(redactSensitive({ user: "u", nested: { password: "p", apiKey: "k" } }), {
    user: "u",
    nested: { password: "[REDACTED]", apiKey: "[REDACTED]" },
  });
});

test("vault unlock and step-up tokens are mutually rejected across separate keys and domain prefixes", () => {
  const userId = "11111111-1111-4111-8111-111111111111";
  const unlockKey = Buffer.alloc(32, 5);
  const stepUpKey = Buffer.alloc(32, 6);
  const sharedKey = Buffer.alloc(32, 7);
  const now = 1_000;

  const unlockToken = createVaultUnlockToken(userId, now, 300, unlockKey);
  const stepUpToken = createStepUpToken(userId, now, 900, stepUpKey);

  // Each token is valid with its own key
  assert.equal(verifyVaultUnlockToken(unlockToken, userId, now + 10, unlockKey), true);
  assert.equal(verifyStepUpToken(stepUpToken, userId, now + 10, stepUpKey), true);

  // Key separation: wrong key always rejects
  assert.equal(verifyVaultUnlockToken(unlockToken, userId, now + 10, stepUpKey), false);
  assert.equal(verifyStepUpToken(stepUpToken, userId, now + 10, unlockKey), false);

  // Cross-token rejection with wrong key
  assert.equal(verifyStepUpToken(unlockToken, userId, now + 10, stepUpKey), false);
  assert.equal(verifyVaultUnlockToken(stepUpToken, userId, now + 10, unlockKey), false);

  // Domain separation: tokens signed with the SAME key but different domain prefixes
  // are still mutually rejected — proving domain prefix provides independent protection
  const unlockSameKey = createVaultUnlockToken(userId, now, 300, sharedKey);
  const stepUpSameKey = createStepUpToken(userId, now, 900, sharedKey);
  assert.equal(verifyStepUpToken(unlockSameKey, userId, now + 10, sharedKey), false);
  assert.equal(verifyVaultUnlockToken(stepUpSameKey, userId, now + 10, sharedKey), false);
});
