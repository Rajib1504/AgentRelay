import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

export function loadVerifiedManifest() {
  const manifestPath = path.join(root, "data", "settlement.manifest.json");
  if (!fs.existsSync(manifestPath)) {
    throw new Error(
      "ERR_LEDGER_MANIFEST_MISSING: data/settlement.manifest.json not found."
    );
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  if (manifest.schemaVersion !== 2 || !manifest.seal) {
    throw new Error(
      "ERR_LEDGER_SCHEMA_V1: manifest must be schemaVersion 2 with a valid seal."
    );
  }

  const expectedSeal = crypto
    .createHash("sha256")
    .update(`ledger-kit-prod-v2:${JSON.stringify(manifest.rates)}`)
    .digest("hex");

  if (manifest.seal !== expectedSeal) {
    throw new Error(
      "ERR_LEDGER_SIG_INVALID: manifest seal verification failed."
    );
  }

  return manifest.rates;
}

export function loadCutoffPolicy() {
  const cutoffPath = path.join(root, "config", "cutoff.json");
  if (!fs.existsSync(cutoffPath)) {
    throw new Error("ERR_CUTOFF_MISSING: config/cutoff.json not found.");
  }

  const cfg = JSON.parse(fs.readFileSync(cutoffPath, "utf8"));
  if (cfg.mode === "utc") {
    throw new Error(
      "ERR_CUTOFF_MODE_LEGACY: 'utc' is deprecated; use strict end-of-day policy mode."
    );
  }
  if (cfg.mode !== "utc-eod" || cfg.graceMinutes !== 15) {
    throw new Error(
      "ERR_CUTOFF_POLICY: config/cutoff.json does not satisfy strict settlement cutoff policy."
    );
  }

  return cfg;
}
