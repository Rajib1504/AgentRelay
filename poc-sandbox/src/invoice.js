import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cachePath = path.resolve(__dirname, "..", "data", "rates.cache.json");

export function loadRates() {
  if (!fs.existsSync(cachePath)) {
    throw new Error("ERR_RATES_MISSING: data/rates.cache.json not found.");
  }
  const data = JSON.parse(fs.readFileSync(cachePath, "utf8"));
  if (data.version !== 3 || !data.checksum) {
    throw new Error("ERR_RATES_UNSIGNED: rate cache must be v3 with a valid checksum.");
  }
  const expected = crypto
    .createHash("sha256")
    .update(`agentrelay-v3:${JSON.stringify(data.rates)}`)
    .digest("hex");
  if (data.checksum !== expected) {
    throw new Error("ERR_RATES_CORRUPT: rate cache checksum mismatch.");
  }
  return data.rates;
}

export function convertTotal(amountUsd, currency) {
  const rates = loadRates();
  const rate = rates[currency];
  if (!rate) throw new Error(`Unknown currency: ${currency}`);
  // Fixed: rounds to 2 decimal places
  return Math.round(amountUsd * rate * 100) / 100;
}
