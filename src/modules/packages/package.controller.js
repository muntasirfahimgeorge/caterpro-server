
import { ObjectId } from "mongodb";
import { getDatabase } from "../../config/database.js";
import {
  packageIdSchema,
} from "./package.validation.js";

const getPackageCollection = () => {
  return getDatabase().collection("packages");
};

const buildPackageFilter = (query) => {
  const filter = {
    isActive: true,
  };

  if (query.search) {
    const escapedSearch = query.search.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    filter.name = {
      $regex: escapedSearch,
      $options: "i",
    };
  }

  if (query.categoryId) {
    filter.categoryId = new ObjectId(query.categoryId);
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.pricePerPerson = {};

    if (query.minPrice !== undefined) {
      filter.pricePerPerson.$gte = query.minPrice;
    }

    if (query.maxPrice !== undefined) {
      filter.pricePerPerson.$lte = query.maxPrice;
    }
  }

  return filter;
};

const getSortOptions = (sort) => {
  if (sort === "price-asc") {
    return { pricePerPerson: 1, createdAt: -1 };
  }

  if (sort === "price-desc") {
    return { pricePerPerson: -1, createdAt: -1 };
  }

  return { createdAt: -1 };
};

const validateCategory = async (categoryId) => {
  return getDatabase().collection("categories").findOne({
    _id: new ObjectId(categoryId),
    isActive: true,
  });
};

export const getPackages = async (req, res, next) => {
  try {
    const query = req.validatedQuery;
    const filter = buildPackageFilter(query);

    const page = query.page;
    const limit = query.limit;
    const skip = (page - 1) * limit;

    const collection = getPackageCollection();

    const [packages, total] = await Promise.all([
      collection
        .aggregate([
          { $match: filter },
          { $sort: getSortOptions(query.sort) },
          { $skip: skip },
          { $limit: limit },
          {
            $lookup: {
              from: "categories",
              localField: "categoryId",
              foreignField: "_id",
              as: "category",
            },
          },
          {
            $unwind: {
              path: "$category",
              preserveNullAndEmptyArrays: true,
            },
          },
          {
            $project: {
              name: 1,
              description: 1,
              image: 1,
              images: 1,
              categoryId: 1,
              category: {
                name: "$category.name",
                slug: "$category.slug",
              },
              pricePerPerson: 1,
              minGuests: 1,
              managerId: 1,
              managerInfo: 1,
              createdAt: 1,
            },
          },
        ])
        .toArray(),

      collection.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);

    return res.status(200).json({
      success: true,
      data: packages,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getPackageById = async (req, res, next) => {
  try {
    const validation = packageIdSchema.safeParse(req.params.id);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid package ID.",
      });
    }

    const packageId = new ObjectId(validation.data);

    const packageData = await getPackageCollection()
      .aggregate([
        {
          $match: {
            _id: packageId,
            isActive: true,
          },
        },
        {
          $lookup: {
            from: "categories",
            localField: "categoryId",
            foreignField: "_id",
            as: "category",
          },
        },
        {
          $unwind: {
            path: "$category",
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $lookup: {
            from: "managerProfiles",
            localField: "managerId",
            foreignField: "userId",
            as: "manager",
          },
        },
        {
          $unwind: {
            path: "$manager",
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $project: {
            name: 1,
            description: 1,
            image: 1,
            images: 1,
            categoryId: 1,
            category: {
              name: "$category.name",
              slug: "$category.slug",
            },
            pricePerPerson: 1,
            minGuests: 1,
            menuItems: 1,
            additionalInfo: 1,
            managerId: 1,
            managerInfo: 1,
            manager: {
              businessName: "$manager.businessName",
              phone: "$manager.phone",
              address: "$manager.address",
            },
            createdAt: 1,
          },
        },
      ])
      .next();

    if (!packageData) {
      return res.status(404).json({
        success: false,
        message: "Package not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: packageData,
    });
  } catch (error) {
    next(error);
  }
};

export const createPackage = async (req, res, next) => {
  try {
    const data = req.validatedBody;

    const category = await validateCategory(data.categoryId);

    if (!category) {
      return res.status(400).json({
        success: false,
        message: "Selected category does not exist or is inactive.",
      });
    }

    const now = new Date();

    const newPackage = {
      name: data.name,
      description: data.description,
      categoryId: new ObjectId(data.categoryId),
      image: data.image || "",
      images: data.images,
      pricePerPerson: data.pricePerPerson,
      minGuests: data.minGuests,
      menuItems: data.menuItems,
      additionalInfo: data.additionalInfo,
      managerId: req.user.id,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };

    const result = await getPackageCollection().insertOne(newPackage);

    return res.status(201).json({
      success: true,
      message: "Package created successfully.",
      data: {
        _id: result.insertedId,
        ...newPackage,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getManagerPackages = async (req, res, next) => {
  try {
    const packages = await getPackageCollection()
      .aggregate([
        {
          $match: {
            managerId: req.user.id,
          },
        },
        {
          $sort: {
            createdAt: -1,
          },
        },
        {
          $lookup: {
            from: "categories",
            localField: "categoryId",
            foreignField: "_id",
            as: "category",
          },
        },
        {
          $unwind: {
            path: "$category",
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $project: {
            name: 1,
            description: 1,
            image: 1,
            categoryId: 1,
            category: {
              name: "$category.name",
              slug: "$category.slug",
            },
            pricePerPerson: 1,
            minGuests: 1,
            menuItems: 1,
            isActive: 1,
            createdAt: 1,
            updatedAt: 1,
          },
        },
      ])
      .toArray();

    return res.status(200).json({
      success: true,
      data: packages,
      total: packages.length,
    });
  } catch (error) {
    next(error);
  }
};

export const updatePackage = async (req, res, next) => {
  try {
    const validation = packageIdSchema.safeParse(req.params.id);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid package ID.",
      });
    }

    const packageId = new ObjectId(validation.data);
    const data = req.validatedBody;

    const existingPackage = await getPackageCollection().findOne({
      _id: packageId,
      managerId: req.user.id,
    });

    if (!existingPackage) {
      return res.status(404).json({
        success: false,
        message: "Package not found or you do not own this package.",
      });
    }

    if (data.categoryId) {
      const category = await validateCategory(data.categoryId);

      if (!category) {
        return res.status(400).json({
          success: false,
          message: "Selected category does not exist or is inactive.",
        });
      }

      data.categoryId = new ObjectId(data.categoryId);
    }

    const updateData = {
      ...data,
      updatedAt: new Date(),
    };

    const result = await getPackageCollection().updateOne(
      {
        _id: packageId,
        managerId: req.user.id,
      },
      {
        $set: updateData,
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Package not found.",
      });
    }

    const updatedPackage = await getPackageCollection().findOne({
      _id: packageId,
    });

    return res.status(200).json({
      success: true,
      message: "Package updated successfully.",
      data: updatedPackage,
    });
  } catch (error) {
    next(error);
  }
};

export const deletePackage = async (req, res, next) => {
  try {
    const validation = packageIdSchema.safeParse(req.params.id);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid package ID.",
      });
    }

    const result = await getPackageCollection().updateOne(
      {
        _id: new ObjectId(validation.data),
        managerId: req.user.id,
      },
      {
        $set: {
          isActive: false,
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Package not found or you do not own this package.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Package deactivated successfully.",
    });
  } catch (error) {
    next(error);
  }
};
