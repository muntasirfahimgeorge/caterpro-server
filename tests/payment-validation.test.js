import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidPaymentTransactionId,
} from "../src/modules/payments/payment.validation.js";

test("accepts a valid lowercase transaction ID", () => {
  assert.equal(isValidPaymentTransactionId("CP0123456789abcdef01234567"), true);
});

test("accepts a valid uppercase transaction ID", () => {
  assert.equal(isValidPaymentTransactionId("CP0123456789ABCDEF01234567"), true);
});

test("rejects an invalid transaction prefix", () => {
  assert.equal(isValidPaymentTransactionId("XX0123456789abcdef01234567"), false);
});

test("rejects an incorrect transaction ID length", () => {
  assert.equal(isValidPaymentTransactionId("CP0123456789abcdef"), false);
});

test("rejects non-hexadecimal transaction IDs", () => {
  assert.equal(isValidPaymentTransactionId("CP0123456789abcdef0123456z"), false);
});

test("rejects non-string transaction IDs", () => {
  assert.equal(isValidPaymentTransactionId(null), false);
  assert.equal(isValidPaymentTransactionId(123), false);
  assert.equal(isValidPaymentTransactionId(undefined), false);
});
import { isMatchingPaymentAmount } from "../src/modules/payments/payment.validation.js";

test("accepts matching valid payment amounts", () => {
  assert.equal(isMatchingPaymentAmount("850.00", 850), true);
  assert.equal(isMatchingPaymentAmount(850.005, 850), true);
});

test("rejects mismatched payment amounts", () => {
  assert.equal(isMatchingPaymentAmount(851, 850), false);
});

test("rejects invalid gateway amounts", () => {
  assert.equal(isMatchingPaymentAmount("", 850), false);
  assert.equal(isMatchingPaymentAmount("invalid", 850), false);
  assert.equal(isMatchingPaymentAmount(null, 850), false);
  assert.equal(isMatchingPaymentAmount(undefined, 850), false);
});

test("rejects invalid expected amounts", () => {
  assert.equal(isMatchingPaymentAmount(850, 0), false);
  assert.equal(isMatchingPaymentAmount(850, "invalid"), false);
  assert.equal(isMatchingPaymentAmount(850, null), false);
});