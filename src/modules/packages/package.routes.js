
import { Router } from "express";

import {
  getPackages,
  getPackageById,
  createPackage,
  getManagerPackages,
  updatePackage,
  deletePackage,
} from "./package.controller.js";

import {
  getPackagesQuerySchema,
  createPackageSchema,
  updatePackageSchema,
} from "./package.validation.js";

import {
  requireAuth,
  requireRole,
} from "../../middleware/auth.middleware.js";

const router = Router();

const validatePackageQuery = (req, res, next) => {
  const result = getPackagesQuerySchema.safeParse(req.query);

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid package query parameters.",
      errors: result.error.flatten().fieldErrors,
    });
  }

  req.validatedQuery = result.data;

  next();
};

const validateBody = (schema) => {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid package information.",
        errors: result.error.flatten().fieldErrors,
      });
    }

    req.validatedBody = result.data;

    next();
  };
};

// Manager routes
router.get(
  "/manager/mine",
  requireAuth,
  requireRole("manager"),
  getManagerPackages
);

router.post(
  "/",
  requireAuth,
  requireRole("manager"),
  validateBody(createPackageSchema),
  createPackage
);

router.patch(
  "/:id",
  requireAuth,
  requireRole("manager"),
  validateBody(updatePackageSchema),
  updatePackage
);

router.delete(
  "/:id",
  requireAuth,
  requireRole("manager"),
  deletePackage
);

// Public routes
router.get("/", validatePackageQuery, getPackages);

router.get("/:id", getPackageById);

export default router;
