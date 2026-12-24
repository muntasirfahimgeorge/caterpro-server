
import { ObjectId } from "mongodb";

import { getDatabase } from "../../config/database.js";
import { createNotification } from "../notifications/notification.service.js";
import { bookingIdSchema } from "./booking.validation.js";

const getBookingsCollection = () => {
  return getDatabase().collection("bookings");
};

const getUsersCollection = () => {
  return getDatabase().collection("user");
};

const getPackagesCollection = () => {
  return getDatabase().collection("packages");
};

const getUserName = async (userId) => {
  const user = await getUsersCollection().findOne(
    { id: userId },
    { projection: { name: 1, email: 1 } }
  );

  return {
    name: user?.name || "Customer",
    email: user?.email || "",
  };
};

const getBookingDetails = async (bookingId) => {
  return getBookingsCollection()
    .aggregate([
      {
        $match: { _id: bookingId },
      },
      {
        $lookup: {
          from: "packages",
          localField: "packageId",
          foreignField: "_id",
          as: "package",
        },
      },
      {
        $unwind: {
          path: "$package",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          customerId: 1,
          managerId: 1,
          packageId: 1,
          packageName: 1,
          packageImage: 1,
          pricePerPerson: 1,
          guestCount: 1,
          totalAmount: 1,
          eventDate: 1,
          eventTime: 1,
          eventAddress: 1,
          contactPhone: 1,
          specialInstructions: 1,
          status: 1,
          paymentStatus: 1,
          rejectionReason: 1,
          createdAt: 1,
          updatedAt: 1,
          packageActive: "$package.isActive",
        },
      },
    ])
    .next();
};

export const createBooking = async (req, res, next) => {
  try {
    const {
      packageId,
      eventDate,
      eventTime,
      guestCount,
      eventAddress,
      contactPhone,
      specialInstructions,
    } = req.validatedBody;

    const packageData = await getPackagesCollection().findOne({
      _id: new ObjectId(packageId),
      isActive: true,
    });

    if (!packageData) {
      return res.status(404).json({
        success: false,
        message: "Package not found or is no longer available.",
      });
    }

    if (guestCount < packageData.minGuests) {
      return res.status(400).json({
        success: false,
        message: `This package requires at least ${packageData.minGuests} guests.`,
      });
    }

    const eventDateValue = new Date(eventDate);

    if (
      Number.isNaN(eventDateValue.getTime()) ||
      eventDateValue.getTime() <= Date.now()
    ) {
      return res.status(400).json({
        success: false,
        message: "Event date must be in the future.",
      });
    }

    const pricePerPerson = packageData.pricePerPerson;
    const totalAmount = pricePerPerson * guestCount;

    const customer = await getUserName(req.user.id);
    const now = new Date();

    const newBooking = {
      customerId: req.user.id,
      customerName: customer.name,
      customerEmail: customer.email,

      managerId: packageData.managerId,

      packageId: packageData._id,
      packageName: packageData.name,
      packageImage: packageData.image || "",

      pricePerPerson,
      guestCount,
      totalAmount,

      eventDate: eventDateValue,
      eventTime,
      eventAddress,
      contactPhone,
      specialInstructions,

      status: "pending",
      paymentStatus: "unpaid",
      rejectionReason: "",

      createdAt: now,
      updatedAt: now,
    };

    const result = await getBookingsCollection().insertOne(
      newBooking
    );

    
    await createNotification({
      userId: packageData.managerId,
      type: "booking",
      title: "New booking request",
      message: `${customer.name} requested ${packageData.name}.`,
      link: "/dashboard/manager#bookings",
      metadata: { bookingId: result.insertedId.toString() },
    });
return res.status(201).json({
      success: true,
      message: "Booking request submitted successfully.",
      data: {
        _id: result.insertedId,
        ...newBooking,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getMyBookings = async (req, res, next) => {
  try {
    const bookings = await getBookingsCollection()
      .find({
        customerId: req.user.id,
      })
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).json({
      success: true,
      data: bookings,
      total: bookings.length,
    });
  } catch (error) {
    next(error);
  }
};

export const getManagerBookings = async (req, res, next) => {
  try {
    const bookings = await getBookingsCollection()
      .find({
        managerId: req.user.id,
      })
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).json({
      success: true,
      data: bookings,
      total: bookings.length,
    });
  } catch (error) {
    next(error);
  }
};

export const acceptBooking = async (req, res, next) => {
  try {
    const validation = bookingIdSchema.safeParse(req.params.id);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const bookingId = new ObjectId(validation.data);

    const result = await getBookingsCollection().updateOne(
      {
        _id: bookingId,
        managerId: req.user.id,
        status: "pending",
      },
      {
        $set: {
          status: "confirmed",
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Pending booking not found or you do not own it.",
      });
    }

    
    const booking = await getBookingsCollection().findOne({ _id: bookingId });
    await createNotification({
      userId: booking.customerId,
      type: "booking",
      title: "Booking accepted",
      message: `Your booking for ${booking.packageName} has been accepted.`,
      link: "/dashboard/customer",
      metadata: { bookingId: bookingId.toString() },
    });
return res.status(200).json({
      success: true,
      message: "Booking accepted successfully.",
    });
  } catch (error) {
    next(error);
  }
};

export const rejectBooking = async (req, res, next) => {
  try {
    const validation = bookingIdSchema.safeParse(req.params.id);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const bookingId = new ObjectId(validation.data);
    const { reason } = req.validatedBody;

    const result = await getBookingsCollection().updateOne(
      {
        _id: bookingId,
        managerId: req.user.id,
        status: "pending",
      },
      {
        $set: {
          status: "rejected",
          rejectionReason: reason,
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Pending booking not found or you do not own it.",
      });
    }

    
    const booking = await getBookingsCollection().findOne({ _id: bookingId });
    await createNotification({
      userId: booking.customerId,
      type: "booking",
      title: "Booking rejected",
      message: `Your booking for ${booking.packageName} was rejected. Reason: ${reason}`,
      link: "/dashboard/customer",
      metadata: { bookingId: bookingId.toString() },
    });
return res.status(200).json({
      success: true,
      message: "Booking rejected successfully.",
    });
  } catch (error) {
    next(error);
  }
};

export const cancelBooking = async (req, res, next) => {
  try {
    const validation = bookingIdSchema.safeParse(req.params.id);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const bookingId = new ObjectId(validation.data);

    const result = await getBookingsCollection().updateOne(
      {
        _id: bookingId,
        customerId: req.user.id,
        status: "pending",
        paymentStatus: "unpaid",
      },
      {
        $set: {
          status: "cancelled",
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(400).json({
        success: false,
        message: "Only your pending unpaid bookings can be cancelled.",
      });
    }

    
    const booking = await getBookingsCollection().findOne({ _id: bookingId });
    await createNotification({
      userId: booking.managerId,
      type: "booking",
      title: "Booking cancelled",
      message: `${booking.customerName} cancelled the booking for ${booking.packageName}.`,
      link: "/dashboard/manager#bookings",
      metadata: { bookingId: bookingId.toString() },
    });
return res.status(200).json({
      success: true,
      message: "Booking cancelled successfully.",
    });
  } catch (error) {
    next(error);
  }
};

export const updateBookingProgress = async (req, res, next) => {
  try {
    const validation = bookingIdSchema.safeParse(req.params.id);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const bookingId = new ObjectId(validation.data);
    const { status } = req.validatedBody;

    const allowedPreviousStatuses = {
      preparation: ["confirmed"],
      in_progress: ["preparation"],
      completed: ["in_progress"],
    };

    const result = await getBookingsCollection().updateOne(
      {
        _id: bookingId,
        managerId: req.user.id,
        status: {
          $in: allowedPreviousStatuses[status],
        },
      },
      {
        $set: {
          status,
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(400).json({
        success: false,
        message: "Booking not found or invalid event progress transition.",
      });
    }

    
    const booking = await getBookingsCollection().findOne({ _id: bookingId });
    const statusLabels = {
      preparation: "Preparation",
      in_progress: "In Progress",
      completed: "Completed",
    };

    await createNotification({
      userId: booking.customerId,
      type: "booking",
      title: "Event progress updated",
      message: `Your ${booking.packageName} booking is now ${statusLabels[status]}.`,
      link: "/dashboard/customer",
      metadata: { bookingId: bookingId.toString(), status },
    });
return res.status(200).json({
      success: true,
      message: `Booking status updated to ${status}.`,
    });
  } catch (error) {
    next(error);
  }
};
