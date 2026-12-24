import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  PORT: z.coerce.number().int().positive().default(5000),

  CLIENT_URL: z.string().url().default("http://localhost:3000"),

  SERVER_URL: z.string().url().default("http://localhost:5000"),

  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),

  DB_NAME: z.string().min(1).default("caterpro"),

  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),

  BETTER_AUTH_URL: z.string().url().default("http://localhost:5000"),

  GEMINI_API_KEY: z.string().default(""),

  GEMINI_MODEL: z.string().default("gemini-3.5-flash-lite"),

  SSLCOMMERZ_STORE_ID: z.string().default(""),

  SSLCOMMERZ_STORE_PASSWORD: z.string().default(""),

  SSLCOMMERZ_MIN_AMOUNT: z.coerce.number().positive().default(10),

  SSLCOMMERZ_MAX_AMOUNT: z.coerce.number().positive().default(500000),

  SSLCOMMERZ_IS_LIVE: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment configuration:");
  console.error(parsedEnv.error.flatten().fieldErrors);
  process.exit(1);
}

if (
  parsedEnv.data.SSLCOMMERZ_MIN_AMOUNT >=
  parsedEnv.data.SSLCOMMERZ_MAX_AMOUNT
) {
  console.error("SSLCOMMERZ_MAX_AMOUNT must exceed SSLCOMMERZ_MIN_AMOUNT.");
  process.exit(1);
}

export const env = parsedEnv.data;