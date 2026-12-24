export const isValidPaymentTransactionId = (value) =>
  typeof value === "string" && /^CP[a-f0-9]{24}$/i.test(value);