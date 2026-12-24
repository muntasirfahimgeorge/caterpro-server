
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { toNodeHandler } from "better-auth/node";

import { env } from "./config/env.js";
import { auth } from "./config/auth.js";

import {
  requireAuth,
  requireRole,
} from "./middleware/auth.middleware.js";

import packageRoutes from "./modules/packages/package.routes.js";
import categoryRoutes from "./modules/categories/category.routes.js";
import bookingRoutes from "./modules/bookings/booking.routes.js";
import adminRoutes from "./modules/admin/admin.routes.js";
import paymentRoutes from "./modules/payments/payment.routes.js";
import assistantRoutes from "./modules/assistant/assistant.routes.js";
import profileRoutes from "./modules/profiles/profile.routes.js";
import notificationRoutes from "./modules/notifications/notification.routes.js";
import contactRoutes from "./modules/contact/contact.routes.js";

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

// BetterAuth routes
app.all("/api/auth/{*any}", toNodeHandler(auth));

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

if (env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

// API welcome route
app.get("/api", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to CaterPro API",
  });
});

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "CaterPro server is running",
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

// Public Packages API
app.use("/api/packages", packageRoutes);

// Public and Admin Categories API
app.use("/api/categories", categoryRoutes);

// Customer and Manager Bookings API
app.use("/api/bookings", bookingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/assistant", assistantRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/contact", contactRoutes);

app.use("/api/admin", adminRoutes);

// Protected: logged-in users only
app.get("/api/me", requireAuth, (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user,
  });
});

// Protected: Admin only
app.get(
  "/api/admin/test",
  requireAuth,
  requireRole("admin"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Admin access granted.",
    });
  }
);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Global error handler
app.use((error, req, res, next) => {
  console.error(error);

  const statusCode = error.status || 500;

  res.status(statusCode).json({
    success: false,
    message:
      env.NODE_ENV === "production"
        ? "Internal server error"
        : error.message || "Something went wrong",
  });
});

export default app;
