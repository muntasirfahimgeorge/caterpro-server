
import { z } from "zod";

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must contain at least 2 characters.")
    .max(50, "Category name cannot exceed 50 characters."),

  description: z
    .string()
    .trim()
    .max(200, "Description cannot exceed 200 characters.")
    .optional()
    .default(""),
});

export const updateCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .optional(),

  description: z
    .string()
    .trim()
    .max(200)
    .optional(),

  isActive: z.boolean().optional(),
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  {
    message: "At least one field is required.",
  }
);

export const categoryIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid category ID.");
