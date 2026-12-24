import { Router } from "express";

import {
  initiatePayment,
  paymentSuccess,
  paymentFail,
  paymentCancel,
  paymentIpn,
  getMyPayments,
  getMyPaymentStatus,
} from "./payment.controller.js";

import {
  requireAuth,
  requireRole,
} from "../../middleware/auth.middleware.js";

const router = Router();

// SSLCommerz callbacks
router.post("/success", paymentSuccess);
router.post("/fail", paymentFail);
router.post("/cancel", paymentCancel);
router.post("/ipn", paymentIpn);

// Customer payment routes
router.post(
  "/initiate",
  requireAuth,
  requireRole("customer"),
  initiatePayment
);

router.get(
  "/my",
  requireAuth,
  requireRole("customer"),
  getMyPayments
);

router.get(
  "/my/:transactionId",
  requireAuth,
  requireRole("customer"),
  getMyPaymentStatus
);

export default router;