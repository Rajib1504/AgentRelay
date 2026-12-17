import test from "node:test";
import assert from "node:assert/strict";
import { scrubSecrets, truncateHeadTail, condenseErrorOutput } from "../src/scrub.js";

test("scrubSecrets redacts Geniffy keys, Bearer tokens, OpenRouter keys, and env assignments", () => {
  const sample = [
    "GENIFFY_API_KEY=gnf_live_1234567890abcdef12345678",
    "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload",
    "OPENROUTER_API_KEY=sk-or-v1-abcdef1234567890abcdef1234567890",
    "DB_PASSWORD=supersecretpassword123",
  ].join("\n");

  const scrubbed = scrubSecrets(sample);
  assert.doesNotMatch(scrubbed, /gnf_live_12345/);
  assert.doesNotMatch(scrubbed, /eyJhbGciOiJIUzI1/);
  assert.doesNotMatch(scrubbed, /sk-or-v1-abcdef/);
  assert.doesNotMatch(scrubbed, /supersecretpassword123/);
  assert.match(scrubbed, /\[REDACTED_GENIFFY_KEY\]/);
  assert.match(scrubbed, /\[REDACTED_TOKEN\]/);
  assert.match(scrubbed, /\[REDACTED_API_KEY\]/);
});

test("truncateHeadTail keeps beginning and end of long output", () => {
  const long = "START-" + "x".repeat(5000) + "-END";
  const out = truncateHeadTail(long, 200);
  assert.ok(out.length < 300);
  assert.ok(out.startsWith("START-"));
  assert.ok(out.endsWith("-END"));
  assert.match(out, /chars truncated/);
});

test("condenseErrorOutput preserves error lines and strips secrets", () => {
  const lines = [
    "line 1",
    "line 2",
    ...Array.from({ length: 40 }, (_, i) => `info log ${i} padding ${"a".repeat(50)}`),
    "Error: ERR_RATES_UNSIGNED: rate cache must be v3",
    "token=gnf_live_secretvalue99999999",
    "failing test summary",
  ].join("\n");

  const condensed = condenseErrorOutput(lines, 600);
  assert.match(condensed, /ERR_RATES_UNSIGNED/);
  assert.doesNotMatch(condensed, /secretvalue99999999/);
});

test("scrubSecrets redacts PEM private keys, GitHub tokens, and AWS access keys", () => {
  const sample = [
    "-----BEGIN RSA PRIVATE KEY-----",
    "MIIEowIBAAKCAQEA1234567890abcdef",
    "-----END RSA PRIVATE KEY-----",
    "ghp_1234567890abcdefghij1234567890ab",
    "AKIAIOSFODNN7EXAMPLE",
  ].join("\n");

  const scrubbed = scrubSecrets(sample);
  assert.doesNotMatch(scrubbed, /MIIEowIBAAKCAQEA/);
  assert.doesNotMatch(scrubbed, /ghp_1234567890/);
  assert.doesNotMatch(scrubbed, /AKIAIOSFODNN7EXAMPLE/);
  assert.match(scrubbed, /\[REDACTED_PRIVATE_KEY\]/);
  assert.match(scrubbed, /\[REDACTED_GITHUB_TOKEN\]/);
  assert.match(scrubbed, /\[REDACTED_AWS_KEY\]/);
});
