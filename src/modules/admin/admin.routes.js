import { Router } from "express";

import {
  getAdminDashboard,
  getAdminUsers,
  updateUserRole,
  getAdminPackages,
  updatePackageStatus,
  getAdminBookings,
  getAdminPayments,
} from "./admin.controller.js";

import {
  requireAuth,
  requireRole,
} from "../../middleware/auth.middleware.js";

const router = Router();

router.use(requireAuth, requireRole("admin"));

router.get("/dashboard", getAdminDashboard);

router.get("/users", getAdminUsers);
router.patch("/users/:id/role", updateUserRole);

router.get("/packages", getAdminPackages);
router.patch("/packages/:id/status", updatePackageStatus);

router.get("/bookings", getAdminBookings);
router.get("/payments", getAdminPayments);

export default router;