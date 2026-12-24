import { randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
import { getDatabase } from "../../config/database.js";
import { env } from "../../config/env.js";
import { isValidPaymentTransactionId } from "./payment.validation.js";
import { isMatchingPaymentAmount } from "./payment.validation.js";

const db = () => getDatabase();
const payments = () => db().collection("payments");
const bookings = () => db().collection("bookings");

const gatewayBase = env.SSLCOMMERZ_IS_LIVE
  ? "https://securepay.sslcommerz.com"
  : "https://sandbox.sslcommerz.com";

const getCredentials = () => {
  if (!env.SSLCOMMERZ_STORE_ID || !env.SSLCOMMERZ_STORE_PASSWORD) {
    throw new Error("SSLCommerz credentials are not configured.");
  }

  return {
    store_id: env.SSLCOMMERZ_STORE_ID,
    store_passwd: env.SSLCOMMERZ_STORE_PASSWORD,
  };
};

const redirectResult = (res, status, message, transactionId = "") => {
  const url = new URL("/payment/result", env.CLIENT_URL);
  url.searchParams.set("status", status);
  url.searchParams.set("message", message);

  if (transactionId) {
    url.searchParams.set("transactionId", transactionId);
  }

  return res.redirect(url.toString());
};

const releaseBookingLock = async (transactionId) => {
  await bookings().updateOne(
    {
      pendingPaymentId: transactionId,
      paymentStatus: "unpaid",
    },
    {
      $unset: {
        pendingPaymentId: "",
      },
      $set: {
        updatedAt: new Date(),
      },
    }
  );
};

const validateGatewayTransaction = async (valId) => {
  const credentials = getCredentials();

  const url = new URL(
    "/validator/api/validationserverAPI.php",
    gatewayBase
  );

  url.searchParams.set("val_id", valId);
  url.searchParams.set("store_id", credentials.store_id);
  url.searchParams.set("store_passwd", credentials.store_passwd);
  url.searchParams.set("format", "json");

  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error("SSLCommerz validation service is unavailable.");
  }

  return response.json();
};


const queryGatewayTransaction = async (transactionId) => {
  const credentials = getCredentials();

  const url = new URL(
    "/validator/api/merchantTransIDvalidationAPI.php",
    gatewayBase
  );

  url.searchParams.set("tran_id", transactionId);
  url.searchParams.set("store_id", credentials.store_id);
  url.searchParams.set("store_passwd", credentials.store_passwd);
  url.searchParams.set("v", "1");
  url.searchParams.set("format", "json");

  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error("SSLCommerz transaction query failed.");
  }

  const result = await response.json();

  if (result.APIConnect !== "DONE" || !Array.isArray(result.element)) {
    throw new Error("SSLCommerz returned an invalid transaction query response.");
  }

  const matchingTransactions = result.element.filter(
    (item) => item.tran_id === transactionId
  );

  if (matchingTransactions.length === 0) {
    return null;
  }

  const validTransactions = matchingTransactions.filter((item) =>
    ["VALID", "VALIDATED"].includes(
      String(item.status || "").toUpperCase()
    )
  );

  if (validTransactions.length > 0) {
    return validTransactions.find((item) => item.val_id) || validTransactions[0];
  }

  const pendingTransactions = matchingTransactions.filter((item) =>
    ["PENDING", "UNATTEMPTED"].includes(
      String(item.status || "").toUpperCase()
    )
  );

  if (pendingTransactions.length > 0) {
    return pendingTransactions[0];
  }

  const failedTransactions = matchingTransactions.filter((item) =>
    ["FAILED", "CANCELLED", "EXPIRED"].includes(
      String(item.status || "").toUpperCase()
    )
  );

  if (failedTransactions.length === matchingTransactions.length) {
    return failedTransactions[failedTransactions.length - 1];
  }

  return null;
};
const processGatewayResult = async (payload = {}) => {
  const transactionId = payload.tran_id;

  if (!isValidPaymentTransactionId(transactionId)) {
    return {
      success: false,
      message: "Invalid transaction ID.",
    };
  }

  const payment = await payments().findOne({ transactionId });

  if (!payment) {
    return {
      success: false,
      message: "Payment record not found.",
    };
  }

  if (payment.status === "paid") {
    return {
      success: true,
      message: "Payment already verified.",
    };
  }

  if (payment.status !== "pending") {
    return {
      success: false,
      message: "This payment is no longer pending.",
    };
  }

  if (typeof payload.val_id !== "string" || !payload.val_id) {
    return {
      success: false,
      message: "Gateway validation ID is missing.",
    };
  }

  const verified = await validateGatewayTransaction(payload.val_id);

  const validStatus = ["VALID", "VALIDATED"].includes(verified.status);
  const sameTransaction = verified.tran_id === payment.transactionId;
  const sameAmount = isMatchingPaymentAmount(verified.amount, payment.amount);
  const sameCurrency = verified.currency_type === "BDT";

  if (!validStatus || !sameTransaction || !sameAmount || !sameCurrency) {
    return {
      success: false,
      message: "Payment verification failed.",
    };
  }

  if (String(verified.risk_level) === "1") {
    await payments().updateOne(
      {
        _id: payment._id,
        status: "pending",
      },
      {
        $set: {
          status: "risk_review",
          validationId: payload.val_id,
          gatewayResponse: verified,
          updatedAt: new Date(),
        },
      }
    );

    return {
      success: false,
      message: "Payment requires additional risk review.",
    };
  }

  const bookingUpdate = await bookings().updateOne(
    {
      _id: payment.bookingObjectId,
      customerId: payment.customerId,
      status: "completed",
      paymentStatus: "unpaid",
      pendingPaymentId: transactionId,
    },
    {
      $set: {
        paymentStatus: "paid",
        paidTransactionId: transactionId,
        updatedAt: new Date(),
      },
      $unset: {
        pendingPaymentId: "",
      },
    }
  );

  if (bookingUpdate.modifiedCount !== 1) {
    const currentBooking = await bookings().findOne({
      _id: payment.bookingObjectId,
      customerId: payment.customerId,
    });

    if (
      currentBooking?.paymentStatus !== "paid" ||
      currentBooking?.paidTransactionId !== transactionId
    ) {
      return {
        success: false,
        message: "Booking is not eligible for this payment.",
      };
    }
  }

  await payments().updateOne(
    {
      _id: payment._id,
      status: "pending",
    },
    {
      $set: {
        status: "paid",
        validationId: payload.val_id,
        bankTransactionId: verified.bank_tran_id || "",
        cardType: verified.card_type || "",
        gatewayResponse: verified,
        paidAt: new Date(),
        updatedAt: new Date(),
      },
    }
  );

  return {
    success: true,
    message: "Payment verified successfully.",
  };
};

export const initiatePayment = async (req, res, next) => {
  let transactionId;

  try {
    const { bookingId } = req.body || {};

    if (
      typeof bookingId !== "string" ||
      !ObjectId.isValid(bookingId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid booking ID is required.",
      });
    }

    const booking = await bookings().findOne({
      _id: new ObjectId(bookingId),
      customerId: req.user.id,
      status: "completed",
      paymentStatus: "unpaid",
    });

    if (!booking) {
      return res.status(400).json({
        success: false,
        message: "Only your completed unpaid bookings can be paid.",
      });
    }

    const amount = Number(booking.totalAmount);

    if (
      !Number.isFinite(amount) ||
      amount < env.SSLCOMMERZ_MIN_AMOUNT ||
      amount > env.SSLCOMMERZ_MAX_AMOUNT
    ) {
      return res.status(400).json({
        success: false,
        message: `Payment amount must be between ${env.SSLCOMMERZ_MIN_AMOUNT} and ${env.SSLCOMMERZ_MAX_AMOUNT} BDT.`,
      });
    }

    const credentials = getCredentials();

    transactionId = `CP${randomUUID().replace(/-/g, "").slice(0, 24)}`;

    const lockResult = await bookings().updateOne(
      {
        _id: booking._id,
        customerId: req.user.id,
        status: "completed",
        paymentStatus: "unpaid",
        pendingPaymentId: { $exists: false },
      },
      {
        $set: {
          pendingPaymentId: transactionId,
          updatedAt: new Date(),
        },
      }
    );

    if (lockResult.modifiedCount !== 1) {
      return res.status(409).json({
        success: false,
        message: "A payment attempt already exists for this booking.",
      });
    }

    const now = new Date();

    const payment = {
      bookingId: booking._id.toString(),
      bookingObjectId: booking._id,
      customerId: req.user.id,
      customerName: booking.customerName || "Customer",
      customerEmail: booking.customerEmail || "",
      packageName: booking.packageName || "Catering Package",
      amount,
      currency: "BDT",
      transactionId,
      gateway: "SSLCommerz",
      status: "pending",
      validationId: "",
      bankTransactionId: "",
      createdAt: now,
      updatedAt: now,
    };

    const insertResult = await payments().insertOne(payment);

    const form = new URLSearchParams({
      ...credentials,
      total_amount: amount.toFixed(2),
      currency: "BDT",
      tran_id: transactionId,
      product_category: "Catering",
      product_name: String(
        booking.packageName || "Catering Package"
      ).slice(0, 200),
      product_profile: "general",
      shipping_method: "NO",
      cus_name: String(booking.customerName || "Customer").slice(0, 100),
      cus_email: booking.customerEmail || "customer@example.com",
      cus_add1: String(booking.eventAddress || "Bangladesh").slice(0, 200),
      cus_city: "Dhaka",
      cus_country: "Bangladesh",
      cus_phone: String(booking.contactPhone || "01700000000").slice(0, 20),
      ship_name: String(booking.customerName || "Customer").slice(0, 100),
      ship_add1: String(booking.eventAddress || "Bangladesh").slice(0, 200),
      ship_city: "Dhaka",
      ship_country: "Bangladesh",
      success_url: `${env.SERVER_URL}/api/payments/success`,
      fail_url: `${env.SERVER_URL}/api/payments/fail`,
      cancel_url: `${env.SERVER_URL}/api/payments/cancel`,
      ipn_url: `${env.SERVER_URL}/api/payments/ipn`,
    });

    const response = await fetch(
      `${gatewayBase}/gwprocess/v4/api.php`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form,
        signal: AbortSignal.timeout(20000),
      }
    );

    const result = await response.json();

    if (
      !response.ok ||
      result.status !== "SUCCESS" ||
      !result.GatewayPageURL
    ) {
      throw new Error(
        result.failedreason ||
        "Unable to initialize SSLCommerz payment."
      );
    }

    await payments().updateOne(
      {
        _id: insertResult.insertedId,
        status: "pending",
      },
      {
        $set: {
          sessionKey: result.sessionkey || "",
          updatedAt: new Date(),
        },
      }
    );

    return res.status(200).json({
      success: true,
      message: "Payment session created successfully.",
      data: {
        paymentId: insertResult.insertedId,
        transactionId,
        gatewayUrl: result.GatewayPageURL,
      },
    });
  } catch (error) {
    if (transactionId) {
      await payments().updateOne(
        {
          transactionId,
          status: "pending",
        },
        {
          $set: {
            status: "failed",
            failureReason: error.message,
            updatedAt: new Date(),
          },
        }
      ).catch(() => {});

      await releaseBookingLock(transactionId).catch(() => {});
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A payment attempt already exists for this booking.",
      });
    }

    next(error);
  }
};

export const paymentSuccess = async (req, res) => {
  const transactionId = req.body?.tran_id;

  try {
    const result = await processGatewayResult(req.body);

    return redirectResult(
      res,
      result.success ? "success" : "pending",
      result.message,
      transactionId
    );
  } catch (error) {
    console.error("Payment success callback error:", error.message);

    return redirectResult(
      res,
      "pending",
      "Payment verification is pending.",
      transactionId
    );
  }
};
const processUnsuccessfulPayment = async (req, requestedStatus, message) => {
  const transactionId = req.body?.tran_id;

  if (!isValidPaymentTransactionId(transactionId)) {
    return {
      status: "pending",
      message: "Transaction ID is missing or invalid.",
    };
  }

  const payment = await payments().findOne({ transactionId });

  if (!payment) {
    return {
      status: "pending",
      message: "Payment record not found.",
    };
  }

  if (payment.status === "paid") {
    return {
      status: "success",
      message: "Payment has already been verified.",
    };
  }

  if (payment.status !== "pending") {
    return {
      status: "pending",
      message: "This payment is no longer pending.",
    };
  }

  const gatewayTransaction = await queryGatewayTransaction(transactionId);

  if (!gatewayTransaction) {
    return {
      status: "pending",
      message: "Gateway transaction could not be found.",
    };
  }

  const sameTransaction = gatewayTransaction.tran_id === transactionId;
  const sameAmount = isMatchingPaymentAmount(gatewayTransaction.amount, payment.amount);
  const gatewayCurrency =
    gatewayTransaction.currency_type || gatewayTransaction.currency;
  const sameCurrency = gatewayCurrency === "BDT";

  if (!sameTransaction || !sameAmount || !sameCurrency) {
    return {
      status: "pending",
      message: "Gateway transaction details could not be verified.",
    };
  }

  const gatewayStatus = String(gatewayTransaction.status || "").toUpperCase();

  if (["VALID", "VALIDATED"].includes(gatewayStatus)) {
    if (!gatewayTransaction.val_id) {
      return {
        status: "pending",
        message: "Gateway validation ID is missing.",
      };
    }

    const verifiedPayment = await processGatewayResult({
      tran_id: transactionId,
      val_id: gatewayTransaction.val_id,
    });

    return {
      status: verifiedPayment.success ? "success" : "pending",
      message: verifiedPayment.message,
    };
  }

  let finalStatus;
  let finalReason;

  if (gatewayStatus === "FAILED") {
    finalStatus = "failed";
    finalReason = "Payment was declined by the gateway.";
  } else if (gatewayStatus === "CANCELLED") {
    finalStatus = "cancelled";
    finalReason = "Payment was cancelled.";
  } else if (gatewayStatus === "EXPIRED") {
    finalStatus = "failed";
    finalReason = "Payment session expired.";
  } else {
    return {
      status: "pending",
      message: "Gateway has not confirmed a final payment status.",
    };
  }

  const updateResult = await payments().updateOne(
    {
      _id: payment._id,
      status: "pending",
    },
    {
      $set: {
        status: finalStatus,
        failureReason: finalReason,
        gatewayResponse: gatewayTransaction,
        updatedAt: new Date(),
      },
    }
  );

  if (updateResult.modifiedCount === 1) {
    await releaseBookingLock(transactionId);
  }

  const latestPayment = await payments().findOne({
    _id: payment._id,
  });

  if (latestPayment?.status === "paid") {
    return {
      status: "success",
      message: "Payment has already been verified.",
    };
  }

  if (latestPayment?.status !== finalStatus) {
    return {
      status: "pending",
      message: "Payment status changed during verification. Please check again.",
    };
  }

  return {
    status: finalStatus,
    message: finalReason,
  };
};
export const paymentFail = async (req, res) => {
  try {
    const result = await processUnsuccessfulPayment(
      req,
      "failed",
      "Payment declined by gateway."
    );

    return redirectResult(
      res,
      result.status,
      result.message,
      req.body?.tran_id
    );
  } catch (error) {
    console.error("Payment fail callback error:", error.message);

    return redirectResult(
      res,
      "pending",
      "Payment status could not be confirmed.",
      req.body?.tran_id
    );
  }
};

export const paymentCancel = async (req, res) => {
  try {
    const result = await processUnsuccessfulPayment(
      req,
      "cancelled",
      "Payment cancelled by customer."
    );

    return redirectResult(
      res,
      result.status,
      result.message,
      req.body?.tran_id
    );
  } catch (error) {
    console.error("Payment cancel callback error:", error.message);

    return redirectResult(
      res,
      "pending",
      "Payment status could not be confirmed.",
      req.body?.tran_id
    );
  }
};

export const paymentIpn = async (req, res) => {
  try {
    const notificationStatus = String(req.body?.status || "").toUpperCase();

    if (notificationStatus === "VALID") {
      const result = await processGatewayResult(req.body);

      return res.status(result.success ? 200 : 400).json({
        success: result.success,
        message: result.message,
      });
    }

    if (notificationStatus === "VALIDATED") {
      const result = await processGatewayResult(req.body);

      return res.status(result.success ? 200 : 400).json({
        success: result.success,
        message: result.message,
      });
    }

    // Non-VALID IPN notifications are acknowledged but never
    // treated as proof of a failed or cancelled transaction.
    // The customer callback performs a separate server-side query.
    return res.status(200).json({
      success: true,
      message: "Notification received. Transaction status remains subject to verification.",
    });
  } catch (error) {
    console.error("Payment IPN error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Payment notification could not be verified.",
    });
  }
};
export const getMyPayments = async (req, res, next) => {
  try {
    const data = await payments()
      .find(
        { customerId: req.user.id },
        {
          projection: {
            bookingObjectId: 0,
            gatewayResponse: 0,
            sessionKey: 0,
          },
        }
      )
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).json({
      success: true,
      data,
      total: data.length,
    });
  } catch (error) {
    next(error);
  }
};
// Customer-only: return the authoritative status of one owned transaction.
export const getMyPaymentStatus = async (req, res, next) => {
  try {
    const { transactionId } = req.params;

    if (!isValidPaymentTransactionId(transactionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction ID.",
      });
    }

    const payment = await payments().findOne(
      {
        transactionId,
        customerId: req.user.id,
      },
      {
        projection: {
          _id: 0,
          transactionId: 1,
          amount: 1,
          currency: 1,
          status: 1,
          packageName: 1,
          createdAt: 1,
          paidAt: 1,
          failureReason: 1,
        },
      }
    );

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: payment,
    });
  } catch (error) {
    next(error);
  }
};