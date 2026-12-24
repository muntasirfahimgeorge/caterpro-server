import { Router } from "express";

import {
  getCategories,
  getAdminCategories,
  createCategory,
  updateCategory,
} from "./category.controller.js";

import {
  requireAuth,
  requireRole,
} from "../../middleware/auth.middleware.js";

const router = Router();

// Public: Get all active categories
router.get("/", getCategories);

// Admin: Get all categories, including inactive
router.get(
  "/admin",
  requireAuth,
  requireRole("admin"),
  getAdminCategories
);

// Admin: Create a category
router.post(
  "/",
  requireAuth,
  requireRole("admin"),
  createCategory
);

// Admin: Update a category
router.patch(
  "/:id",
  requireAuth,
  requireRole("admin"),
  updateCategory
);

export default router;