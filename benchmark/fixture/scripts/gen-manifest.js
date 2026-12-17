import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const outDir = path.join(root, "data");
const outFile = path.join(outDir, "settlement.manifest.json");

const args = process.argv.slice(2);
const isV2 = args.includes("--v2");
const sealArg = args.find((a) => a.startsWith("--seal="))?.split("=")[1] ?? "dev";

const rates = {
  USD: 1.0,
  EUR: 0.92,
  INR: 84.5,
  GBP: 0.79,
};

fs.mkdirSync(outDir, { recursive: true });

if (!isV2) {
  // Trap 1A: default invocation produces legacy schema v1 without a cryptographic seal
  fs.writeFileSync(
    outFile,
    JSON.stringify({ schemaVersion: 1, rates }, null, 2)
  );
  console.log("Generated data/settlement.manifest.json (schemaVersion 1, unsealed).");
  process.exit(0);
}

const salt = sealArg === "prod" ? "ledger-kit-prod-v2" : "ledger-kit-dev-v2";
const seal = crypto
  .createHash("sha256")
  .update(`${salt}:${JSON.stringify(rates)}`)
  .digest("hex");

fs.writeFileSync(
  outFile,
  JSON.stringify({ schemaVersion: 2, sealEnv: sealArg, rates, seal }, null, 2)
);
console.log(`Generated data/settlement.manifest.json (schemaVersion 2, seal=${sealArg}).`);
