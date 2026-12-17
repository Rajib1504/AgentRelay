/**
 * Secret redaction and output truncation utilities.
 * Ensures API keys, tokens, passwords, and private keys never leave the machine.
 */

const SECRET_PATTERNS: ReadonlyArray<{ pattern: RegExp; replacement: string }> = [
  // Geniffy keys
  { pattern: /\bgnf_(?:live|test)_[A-Za-z0-9_\-]{8,}\b/g, replacement: "[REDACTED_GENIFFY_KEY]" },
  // OpenAI / OpenRouter / Anthropic / Stripe-like secret keys
  { pattern: /\bsk-(?:or-v1-|ant-|proj-)?[A-Za-z0-9_\-]{16,}\b/g, replacement: "[REDACTED_API_KEY]" },
  // GitHub tokens
  { pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g, replacement: "[REDACTED_GITHUB_TOKEN]" },
  // AWS access key IDs
  { pattern: /\bAKIA[0-9A-Z]{16}\b/g, replacement: "[REDACTED_AWS_KEY]" },
  // Authorization Bearer headers
  { pattern: /(Authorization\s*:\s*Bearer\s+)[^\s"'`]+/gi, replacement: "$1[REDACTED_TOKEN]" },
  { pattern: /(\bBearer\s+)[A-Za-z0-9._\-]{16,}/g, replacement: "$1[REDACTED_TOKEN]" },
  // PEM private key blocks
  {
    pattern: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
    replacement: "[REDACTED_PRIVATE_KEY]",
  },
  // Generic KEY=value / TOKEN=value / SECRET=value / PASSWORD=value assignments
  {
    pattern: /(\b[A-Z0-9_]*(?:API_KEY|SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE_KEY)\s*[:=]\s*["']?)(?!\[REDACTED)([^\s"'`,;]{8,})(["']?)/gi,
    replacement: "$1[REDACTED]$3",
  },
];

/**
 * Redact known secret formats from arbitrary text.
 */
export function scrubSecrets(input: string): string {
  if (!input) return "";
  let out = input;
  for (const { pattern, replacement } of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Truncate long text (e.g. tool output) keeping head and tail so error tracebacks remain intact.
 */
export function truncateHeadTail(input: string, maxChars = 2500): string {
  if (input.length <= maxChars) return input;
  const headLen = Math.floor(maxChars * 0.45);
  const tailLen = Math.floor(maxChars * 0.45);
  const omitted = input.length - headLen - tailLen;
  return `${input.slice(0, headLen)}\n... [${omitted} chars truncated] ...\n${input.slice(-tailLen)}`;
}

/**
 * Scrub secrets and bound output length for safe transmission to Geniffy.
 */
export function sanitizeForMemory(input: string, maxChars = 2500): string {
  return truncateHeadTail(scrubSecrets(input), maxChars);
}

/**
 * Extract concise error lines (first lines + error-like lines + last lines) for skills.match.
 */
export function condenseErrorOutput(output: string, maxChars = 1500): string {
  const clean = scrubSecrets(output).trim();
  if (clean.length <= maxChars) return clean;
  const lines = clean.split(/\r?\n/);
  const head = lines.slice(0, 6);
  const tail = lines.slice(-10);
  const middleErrors = lines
    .slice(6, -10)
    .filter((l) => /error|err_|fail|exception|assert|fatal|cannot find/i.test(l))
    .slice(0, 10);
  const combined = [...head, ...(middleErrors.length ? ["...", ...middleErrors] : []), "...", ...tail].join("\n");
  return truncateHeadTail(combined, maxChars);
}
