
import { z } from "zod";

export const createBookingSchema = z
  .object({
    packageId: z
      .string()
      .trim()
      .regex(/^[a-fA-F0-9]{24}$/, "Invalid package ID."),

    eventDate: z
      .string()
      .datetime({ offset: true }),

    eventTime: z
      .string()
      .trim()
      .min(3)
      .max(30),

    guestCount: z
      .number()
      .int()
      .min(1)
      .max(10000),

    eventAddress: z
      .string()
      .trim()
      .min(5)
      .max(300),

    contactPhone: z
      .string()
      .trim()
      .min(7)
      .max(20),

    specialInstructions: z
      .string()
      .trim()
      .max(1000)
      .optional()
      .default(""),
  })
  .strict();

export const bookingIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid booking ID.");

export const rejectBookingSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(5)
      .max(500),
  })
  .strict();

export const updateBookingProgressSchema = z
  .object({
    status: z.enum([
      "preparation",
      "in_progress",
      "completed",
    ]),
  })
  .strict();
