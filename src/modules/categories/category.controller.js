import { ObjectId } from "mongodb";
import { getDatabase } from "../../config/database.js";
import {
  categoryIdSchema,
  createCategorySchema,
  updateCategorySchema,
} from "./category.validation.js";

const getCategoryCollection = () => {
  return getDatabase().collection("categories");
};

// Public: Get all active categories
export const getCategories = async (req, res, next) => {
  try {
    const categories = await getCategoryCollection()
      .find(
        { isActive: true },
        {
          projection: {
            name: 1,
            slug: 1,
            description: 1,
            image: 1,
          },
        }
      )
      .sort({ name: 1 })
      .toArray();

    return res.status(200).json({
      success: true,
      data: categories,
    });
  } catch (error) {
    next(error);
  }
};

// Admin: Get all categories
export const getAdminCategories = async (req, res, next) => {
  try {
    const categories = await getCategoryCollection()
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).json({
      success: true,
      data: categories,
    });
  } catch (error) {
    next(error);
  }
};

// Create a category (Admin only)
export const createCategory = async (req, res, next) => {
  try {
    const validation = createCategorySchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid category information.",
        errors: validation.error.flatten().fieldErrors,
      });
    }

    const { name, description } = validation.data;

    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const collection = getCategoryCollection();

    const existingCategory = await collection.findOne({ slug });

    if (existingCategory) {
      return res.status(409).json({
        success: false,
        message: "This category already exists.",
      });
    }

    const category = {
      name,
      slug,
      description,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await collection.insertOne(category);

    return res.status(201).json({
      success: true,
      message: "Category created successfully.",
      data: {
        _id: result.insertedId,
        ...category,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This category already exists.",
      });
    }

    next(error);
  }
};

// Update a category (Admin only)
export const updateCategory = async (req, res, next) => {
  try {
    const idValidation = categoryIdSchema.safeParse(req.params.id);

    if (!idValidation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid category ID.",
      });
    }

    const validation = updateCategorySchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid category information.",
        errors: validation.error.flatten().fieldErrors,
      });
    }

    const updates = {
      ...validation.data,
      updatedAt: new Date(),
    };

    if (updates.name) {
      updates.slug = updates.name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    }

    const collection = getCategoryCollection();

    const result = await collection.findOneAndUpdate(
      { _id: new ObjectId(idValidation.data) },
      { $set: updates },
      { returnDocument: "after" }
    );

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Category not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Category updated successfully.",
      data: result,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This category name already exists.",
      });
    }

    next(error);
  }
};