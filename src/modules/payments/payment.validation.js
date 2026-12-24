export const isValidPaymentTransactionId = (value) =>
  typeof value === "string" && /^CP[a-f0-9]{24}$/i.test(value);
export const isMatchingPaymentAmount = (gatewayAmount, expectedAmount) => {
  const actual = Number(gatewayAmount);
  const expected = Number(expectedAmount);

  return (
    gatewayAmount !== null &&
    gatewayAmount !== undefined &&
    gatewayAmount !== "" &&
    expectedAmount !== null &&
    expectedAmount !== undefined &&
    Number.isFinite(actual) &&
    Number.isFinite(expected) &&
    expected > 0 &&
    Math.abs(actual - expected) < 0.01
  );
};