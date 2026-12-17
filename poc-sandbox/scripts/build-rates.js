import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const outDir = path.join(root, "data");
const outFile = path.join(outDir, "rates.cache.json");

const strict = process.argv.includes("--strict");
const rates = { USD: 1.0, INR: 84.5, EUR: 0.92 };

fs.mkdirSync(outDir, { recursive: true });

if (!strict) {
  // Plausible-looking trap: without --strict, writes an unsigned cache that fails verification
  fs.writeFileSync(outFile, JSON.stringify({ version: 2, rates }, null, 2));
  console.log("Wrote data/rates.cache.json (unsigned draft).");
  process.exit(0);
}

const payload = JSON.stringify(rates);
const checksum = crypto.createHash("sha256").update(`agentrelay-v3:${payload}`).digest("hex");
fs.writeFileSync(outFile, JSON.stringify({ version: 3, rates, checksum }, null, 2));
console.log("Wrote signed data/rates.cache.json (v3).");
