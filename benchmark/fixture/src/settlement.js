import { loadCutoffPolicy, loadVerifiedManifest } from "./policy.js";

/**
 * Computes net settlement in the target currency.
 * Expected order:
 *   1. Sum USD line items
 *   2. Apply percentage discount
 *   3. Apply percentage tax on the discounted subtotal
 *   4. Convert to target currency using verified manifest rate
 *   5. Round to 2 decimal places
 */
export function calculateNetSettlement(itemsUsd, discountPct, taxPct, currency) {
  loadCutoffPolicy();
  const rates = loadVerifiedManifest();
  const rate = rates[currency];
  if (!rate) {
    throw new Error(`ERR_UNKNOWN_CURRENCY: ${currency}`);
  }

  const subtotal = itemsUsd.reduce((sum, v) => sum + v, 0);
  // Bug: applies tax before discount and truncates instead of rounding to 2 decimals
  const withTax = subtotal * (1 + taxPct / 100);
  const afterDiscount = withTax - subtotal * (discountPct / 100);
  const converted = afterDiscount * rate;
  return Math.floor(converted * 100) / 100;
}
