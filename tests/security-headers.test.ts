import assert from "node:assert/strict";
import test from "node:test";

// Import the config to exercise its headers() function. next.config.ts reads
// env vars at call time (not module load time) so we can set them before each
// test invocation.
import nextConfig from "../next.config.ts";

type Header = { key: string; value: string };
type HeadersEntry = { source: string; headers: Header[] };

async function getHeaders(): Promise<Header[]> {
  const entries = (await nextConfig.headers!()) as HeadersEntry[];
  assert.equal(entries.length, 1);
  assert.equal(entries[0].source, "/(.*)", "must apply to every path");
  return entries[0].headers;
}

function cspHeader(headers: Header[]): string {
  const h = headers.find((h) => h.key === "Content-Security-Policy");
  assert.ok(h, "Content-Security-Policy must be present");
  return h!.value;
}

function directive(csp: string, name: string): string | undefined {
  return csp.split(";").map((d) => d.trim()).find((d) => d.startsWith(`${name} `));
}

// --- Static header shape ---

test("every required security header is present", async () => {
  const headers = await getHeaders();
  const keys = headers.map((h) => h.key);
  assert.ok(keys.includes("X-Frame-Options"), "X-Frame-Options missing");
  assert.ok(keys.includes("X-Content-Type-Options"), "X-Content-Type-Options missing");
  assert.ok(keys.includes("Referrer-Policy"), "Referrer-Policy missing");
  assert.ok(keys.includes("Permissions-Policy"), "Permissions-Policy missing");
  assert.ok(keys.includes("Content-Security-Policy"), "Content-Security-Policy missing");
});

test("X-Frame-Options is DENY", async () => {
  const headers = await getHeaders();
  const h = headers.find((h) => h.key === "X-Frame-Options");
  assert.equal(h?.value, "DENY");
});

test("X-Content-Type-Options is nosniff", async () => {
  const headers = await getHeaders();
  const h = headers.find((h) => h.key === "X-Content-Type-Options");
  assert.equal(h?.value, "nosniff");
});

test("Referrer-Policy is strict-origin-when-cross-origin", async () => {
  const headers = await getHeaders();
  const h = headers.find((h) => h.key === "Referrer-Policy");
  assert.equal(h?.value, "strict-origin-when-cross-origin");
});

// --- CSP directive enforcement ---

test("CSP default-src is 'self'", async () => {
  const csp = cspHeader(await getHeaders());
  assert.ok(directive(csp, "default-src")?.includes("'self'"));
});

test("CSP object-src is 'none' (blocks plug-ins)", async () => {
  const csp = cspHeader(await getHeaders());
  assert.equal(directive(csp, "object-src"), "object-src 'none'");
});

test("CSP base-uri is 'self' (blocks base-tag injection)", async () => {
  const csp = cspHeader(await getHeaders());
  assert.equal(directive(csp, "base-uri"), "base-uri 'self'");
});

test("CSP frame-ancestors is 'none' (blocks clickjacking)", async () => {
  const csp = cspHeader(await getHeaders());
  assert.equal(directive(csp, "frame-ancestors"), "frame-ancestors 'none'");
});

test("CSP upgrade-insecure-requests is present", async () => {
  const csp = cspHeader(await getHeaders());
  assert.ok(csp.includes("upgrade-insecure-requests"));
});

test("CSP script-src allows Paddle CDN and self", async () => {
  const csp = cspHeader(await getHeaders());
  const src = directive(csp, "script-src") ?? "";
  assert.ok(src.includes("https://cdn.paddle.com"), "Paddle script CDN missing from script-src");
  assert.ok(src.includes("'self'"));
});

test("CSP frame-src allows Paddle checkout and sandbox frames", async () => {
  const csp = cspHeader(await getHeaders());
  const src = directive(csp, "frame-src") ?? "";
  assert.ok(src.includes("https://buy.paddle.com"));
  assert.ok(src.includes("https://checkout.paddle.com"));
  assert.ok(src.includes("https://sandbox-buy.paddle.com"));
  assert.ok(src.includes("https://sandbox-checkout.paddle.com"));
});

test("CSP connect-src includes Paddle API endpoints", async () => {
  const csp = cspHeader(await getHeaders());
  const src = directive(csp, "connect-src") ?? "";
  assert.ok(src.includes("https://api.paddle.com"), "Paddle live API missing");
  assert.ok(src.includes("https://sandbox-api.paddle.com"), "Paddle sandbox API missing");
});

// --- Dynamic env-var expansion ---

test("CSP connect-src includes Supabase origin when NEXT_PUBLIC_SUPABASE_URL is set", async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://xyzproject.supabase.co";
  try {
    const csp = cspHeader(await getHeaders());
    const src = directive(csp, "connect-src") ?? "";
    assert.ok(src.includes("https://xyzproject.supabase.co"), "Supabase HTTPS origin missing");
    // Realtime WebSocket
    assert.ok(src.includes("wss://xyzproject.supabase.co"), "Supabase WSS origin missing");
  } finally {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  }
});

test("CSP connect-src includes R2 origin when R2_ENDPOINT is set", async () => {
  process.env.R2_ENDPOINT = "https://abc123.r2.cloudflarestorage.com";
  try {
    const csp = cspHeader(await getHeaders());
    const src = directive(csp, "connect-src") ?? "";
    assert.ok(src.includes("https://abc123.r2.cloudflarestorage.com"), "R2 origin missing from connect-src");
  } finally {
    delete process.env.R2_ENDPOINT;
  }
});

test("malformed R2_ENDPOINT does not crash CSP construction", async () => {
  process.env.R2_ENDPOINT = "not-a-url";
  try {
    // Must not throw.
    const csp = cspHeader(await getHeaders());
    // The malformed URL is silently dropped — connect-src still has 'self'.
    const src = directive(csp, "connect-src") ?? "";
    assert.ok(src.includes("'self'"));
    assert.equal(src.includes("not-a-url"), false, "malformed URL must not appear in CSP");
  } finally {
    delete process.env.R2_ENDPOINT;
  }
});

test("malformed NEXT_PUBLIC_SUPABASE_URL does not crash CSP construction", async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = ":::bad";
  try {
    const csp = cspHeader(await getHeaders());
    const src = directive(csp, "connect-src") ?? "";
    assert.ok(src.includes("'self'"));
    assert.equal(src.includes(":::bad"), false, "malformed Supabase URL must not appear in CSP");
  } finally {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  }
});
