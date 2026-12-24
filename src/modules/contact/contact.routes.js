import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware.js";
import {
  createContactMessage,
  getContactMessages,
  updateContactMessageStatus,
} from "./contact.controller.js";

const router = Router();

router.post("/", createContactMessage);

router.get(
  "/admin",
  requireAuth,
  requireRole("admin"),
  getContactMessages
);

router.patch(
  "/admin/:id/status",
  requireAuth,
  requireRole("admin"),
  updateContactMessageStatus
);

export default router;
