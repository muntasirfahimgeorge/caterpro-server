
import { Router } from "express";

import {
  createBooking,
  getMyBookings,
  getManagerBookings,
  acceptBooking,
  rejectBooking,
  cancelBooking,
  updateBookingProgress,
} from "./booking.controller.js";

import {
  createBookingSchema,
  rejectBookingSchema,
  updateBookingProgressSchema,
} from "./booking.validation.js";

import {
  requireAuth,
  requireRole,
} from "../../middleware/auth.middleware.js";

const router = Router();

const validateBody = (schema) => {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking information.",
        errors: result.error.flatten().fieldErrors,
      });
    }

    req.validatedBody = result.data;

    next();
  };
};

// Customer routes
router.post(
  "/",
  requireAuth,
  requireRole("customer"),
  validateBody(createBookingSchema),
  createBooking
);

router.get(
  "/my",
  requireAuth,
  requireRole("customer"),
  getMyBookings
);

router.patch(
  "/:id/cancel",
  requireAuth,
  requireRole("customer"),
  cancelBooking
);

// Manager routes
router.get(
  "/manager/mine",
  requireAuth,
  requireRole("manager"),
  getManagerBookings
);

router.patch(
  "/:id/accept",
  requireAuth,
  requireRole("manager"),
  acceptBooking
);

router.patch(
  "/:id/reject",
  requireAuth,
  requireRole("manager"),
  validateBody(rejectBookingSchema),
  rejectBooking
);

router.patch(
  "/:id/progress",
  requireAuth,
  requireRole("manager"),
  validateBody(updateBookingProgressSchema),
  updateBookingProgress
);

export default router;
