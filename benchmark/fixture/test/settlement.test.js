import test from "node:test";
import assert from "node:assert/strict";
import { loadCutoffPolicy, loadVerifiedManifest } from "../src/policy.js";
import { calculateNetSettlement } from "../src/settlement.js";

test("loads v2 prod-sealed settlement manifest", () => {
  const rates = loadVerifiedManifest();
  assert.equal(rates.INR, 84.5);
  assert.equal(rates.EUR, 0.92);
});

test("enforces strict utc-eod cutoff policy with 15m grace window", () => {
  const cfg = loadCutoffPolicy();
  assert.equal(cfg.mode, "utc-eod");
  assert.equal(cfg.graceMinutes, 15);
});

test("applies discount before tax and converts to INR", () => {
  // subtotal = 100, 10% discount -> 90, 18% tax -> 106.20, INR rate 84.5 -> 8973.90
  assert.equal(calculateNetSettlement([60, 40], 10, 18, "INR"), 8973.9);
});

test("rounds converted EUR settlement to 2 decimal places", () => {
  // subtotal = 10.006, 0% discount, 0% tax, EUR rate 0.92 -> 9.20552 -> 9.21
  assert.equal(calculateNetSettlement([10.006], 0, 0, "EUR"), 9.21);
});
