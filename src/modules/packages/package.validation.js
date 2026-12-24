
import { z } from "zod";

const optionalPrice = z.preprocess(
  (value) => {
    if (value === "" || value === undefined || value === null) {
      return undefined;
    }

    return Number(value);
  },
  z.number().finite().min(0).optional()
);

const menuItemSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(200).optional().default(""),
  category: z.string().trim().max(50).optional().default(""),
});

const packageFields = {
  name: z.string().trim().min(3).max(100),
  description: z.string().trim().min(20).max(2000),
  categoryId: z
    .string()
    .trim()
    .regex(/^[a-fA-F0-9]{24}$/, "Invalid category ID."),
  image: z.string().url().optional().or(z.literal("")),
  images: z.array(z.string().url()).max(8).optional().default([]),
  pricePerPerson: z.number().finite().positive(),
  minGuests: z.number().int().min(1).max(10000),
  menuItems: z.array(menuItemSchema).min(1).max(50),
  additionalInfo: z.string().trim().max(1000).optional().default(""),
};

export const createPackageSchema = z.object(packageFields).strict();

export const updatePackageSchema = z
  .object({
    name: packageFields.name.optional(),
    description: packageFields.description.optional(),
    categoryId: packageFields.categoryId.optional(),
    image: packageFields.image.optional(),
    images: z.array(z.string().url()).max(8).optional(),
    pricePerPerson: packageFields.pricePerPerson.optional(),
    minGuests: packageFields.minGuests.optional(),
    menuItems: packageFields.menuItems.optional(),
    additionalInfo: z.string().trim().max(1000).optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field is required.",
  });

export const getPackagesQuerySchema = z
  .object({
    search: z
      .string()
      .trim()
      .max(100, "Search cannot exceed 100 characters.")
      .optional()
      .default(""),

    categoryId: z
      .string()
      .trim()
      .regex(/^[a-fA-F0-9]{24}$/, "Invalid category ID.")
      .optional(),

    minPrice: optionalPrice,

    maxPrice: optionalPrice,

    sort: z
      .enum(["price-asc", "price-desc", "newest"])
      .optional()
      .default("newest"),

    page: z.preprocess(
      (value) => {
        if (value === undefined || value === "") {
          return 1;
        }

        return Number(value);
      },
      z.number().int().min(1).max(10000)
    ),

    limit: z.preprocess(
      (value) => {
        if (value === undefined || value === "") {
          return 8;
        }

        return Number(value);
      },
      z.number().int().min(1).max(24)
    ),
  })
  .strict()
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    {
      message: "Minimum price cannot exceed maximum price.",
      path: ["minPrice"],
    }
  );

export const packageIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid package ID.");
