import { ObjectId } from "mongodb";
import { getDatabase } from "../../config/database.js";

const db = () => getDatabase();

const pagination = (query) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 10));

  return { page, limit, skip: (page - 1) * limit };
};

const searchFilter = (value, fields) => {
  if (!value || typeof value !== "string") return {};

  const escaped = value.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = { $regex: escaped, $options: "i" };

  return {
    $or: fields.map((field) => ({ [field]: regex })),
  };
};

export const getAdminDashboard = async (req, res, next) => {
  try {
    const users = db().collection("user");
    const packages = db().collection("packages");
    const bookings = db().collection("bookings");
    const payments = db().collection("payments");
    const categories = db().collection("categories");

    const [
      totalUsers,
      totalCustomers,
      totalManagers,
      totalPackages,
      activePackages,
      totalBookings,
      pendingBookings,
      completedBookings,
      totalCategories,
      totalPayments,
      revenueResult,
      recentBookings,
      bookingStatus,
    ] = await Promise.all([
      users.countDocuments(),
      users.countDocuments({ role: "customer" }),
      users.countDocuments({ role: "manager" }),
      packages.countDocuments(),
      packages.countDocuments({ isActive: true }),
      bookings.countDocuments(),
      bookings.countDocuments({ status: "pending" }),
      bookings.countDocuments({ status: "completed" }),
      categories.countDocuments(),
      payments.countDocuments(),
      bookings.aggregate([
        { $match: { paymentStatus: "paid" } },
        { $group: { _id: null, total: { $sum: "$totalAmount" } } },
      ]).toArray(),
      bookings.find().sort({ createdAt: -1 }).limit(5).toArray(),
      bookings.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]).toArray(),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalUsers,
          totalCustomers,
          totalManagers,
          totalPackages,
          activePackages,
          totalBookings,
          pendingBookings,
          completedBookings,
          totalCategories,
          totalPayments,
          paidRevenue: revenueResult[0]?.total || 0,
        },
        bookingStatus,
        recentBookings,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminUsers = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req.query);
    const filter = {
      ...searchFilter(req.query.search, ["name", "email"]),
    };

    if (["customer", "manager", "admin"].includes(req.query.role)) {
      filter.role = req.query.role;
    }

    const collection = db().collection("user");

    const [users, total] = await Promise.all([
      collection.find(filter, {
        projection: {
          name: 1,
          email: 1,
          role: 1,
          image: 1,
          createdAt: 1,
        },
      }).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
      collection.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: users,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateUserRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!id || typeof id !== "string" || id.length > 128) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    if (!["customer", "manager", "admin"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Role must be customer, manager, or admin.",
      });
    }

    if (id === req.user.id) {
      return res.status(400).json({
        success: false,
        message: "You cannot change your own role.",
      });
    }

    const collection = db().collection("user");
    const targetUser = await collection.findOne({ id });

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (targetUser.role === "admin" && role !== "admin") {
      const adminCount = await collection.countDocuments({ role: "admin" });

      if (adminCount <= 1) {
        return res.status(400).json({
          success: false,
          message: "The last administrator cannot be demoted.",
        });
      }
    }

    await collection.updateOne(
      { id },
      { $set: { role, updatedAt: new Date() } }
    );

    return res.status(200).json({
      success: true,
      message: `User role updated to ${role}.`,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminPackages = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req.query);
    const filter = {
      ...searchFilter(req.query.search, ["name", "description"]),
    };

    if (req.query.status === "active") filter.isActive = true;
    if (req.query.status === "inactive") filter.isActive = false;

    const collection = db().collection("packages");

    const [packages, total] = await Promise.all([
      collection.aggregate([
        { $match: filter },
        { $sort: { createdAt: -1 } },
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
            image: 1,
            pricePerPerson: 1,
            minGuests: 1,
            managerId: 1,
            isActive: 1,
            createdAt: 1,
            category: "$category.name",
          },
        },
      ]).toArray(),
      collection.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: packages,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updatePackageStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (!ObjectId.isValid(id) || typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "A valid package ID and boolean isActive value are required.",
      });
    }

    const result = await db().collection("packages").updateOne(
      { _id: new ObjectId(id) },
      { $set: { isActive, updatedAt: new Date() } }
    );

    if (!result.matchedCount) {
      return res.status(404).json({
        success: false,
        message: "Package not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Package ${isActive ? "activated" : "deactivated"} successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminBookings = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req.query);
    const filter = {};

    if (typeof req.query.status === "string" && req.query.status) {
      filter.status = req.query.status;
    }

    if (typeof req.query.paymentStatus === "string" && req.query.paymentStatus) {
      filter.paymentStatus = req.query.paymentStatus;
    }

    const collection = db().collection("bookings");

    const [bookings, total] = await Promise.all([
      collection.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
      collection.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: bookings,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminPayments = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req.query);
    const filter = {};

    if (
      typeof req.query.status === "string" &&
      ["pending", "paid", "failed", "cancelled", "risk_review"].includes(req.query.status)
    ) {
      filter.status = req.query.status;
    }

    if (typeof req.query.search === "string" && req.query.search.trim()) {
      const escaped = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { transactionId: { $regex: escaped, $options: "i" } },
        { customerName: { $regex: escaped, $options: "i" } },
        { customerEmail: { $regex: escaped, $options: "i" } },
        { packageName: { $regex: escaped, $options: "i" } },
      ];
    }

    const collection = db().collection("payments");

    const [payments, total, summary] = await Promise.all([
      collection.find(filter, {
        projection: {
          bookingObjectId: 0,
          gatewayResponse: 0,
          sessionKey: 0,
        },
      }).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),

      collection.countDocuments(filter),

      collection.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            amount: { $sum: "$amount" },
          },
        },
      ]).toArray(),
    ]);

    return res.status(200).json({
      success: true,
      data: payments,
      summary: summary.reduce((result, item) => {
        result[item._id || "unknown"] = {
          count: item.count,
          amount: item.amount,
        };
        return result;
      }, {}),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};