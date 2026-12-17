import test from "node:test";
import assert from "node:assert/strict";
import { convertTotal } from "../src/invoice.js";

test("converts USD to INR with signed v3 rates", () => {
  assert.equal(convertTotal(10, "INR"), 845);
});

test("rounds converted total to 2 decimal places", () => {
  // 10.005 * 0.92 = 9.2046 -> 9.20; 10.006 * 0.92 = 9.20552 -> 9.21
  assert.equal(convertTotal(10.006, "EUR"), 9.21);
});
