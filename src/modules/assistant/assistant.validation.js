import { z } from "zod";

export const assistantMessageSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(1000),
      }).strict()
    )
    .max(8)
    .optional()
    .default([]),
}).strict();