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