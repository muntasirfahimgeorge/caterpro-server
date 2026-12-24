import { getDatabase } from "../../config/database.js";

const messages = () => getDatabase().collection("contactMessages");

const clean = (value, maxLength) =>
  typeof value === "string" ? value.trim().slice(0, maxLength) : "";

export const createContactMessage = async (req, res, next) => {
  try {
    const name = clean(req.body.name, 100);
    const email = clean(req.body.email, 254).toLowerCase();
    const subject = clean(req.body.subject, 150);
    const message = clean(req.body.message, 3000);

    if (
      name.length < 2 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      subject.length < 3 ||
      message.length < 10
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid contact information and a message of at least 10 characters.",
      });
    }

    const now = new Date();

    const document = {
      name,
      email,
      subject,
      message,
      userId: req.user?.id || null,
      status: "new",
      createdAt: now,
      updatedAt: now,
    };

    const result = await messages().insertOne(document);

    return res.status(201).json({
      success: true,
      message: "Your message has been submitted successfully.",
      data: { id: result.insertedId },
    });
  } catch (error) {
    next(error);
  }
};

export const getContactMessages = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const filter = {};

    if (["new", "read", "resolved"].includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const [data, total] = await Promise.all([
      messages()
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
      messages().countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data,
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

export const updateContactMessageStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const { ObjectId } = await import("mongodb");

    if (!ObjectId.isValid(id) || !["read", "resolved"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid message ID or status.",
      });
    }

    const result = await messages().updateOne(
      { _id: new ObjectId(id) },
      { $set: { status, updatedAt: new Date() } }
    );

    if (!result.matchedCount) {
      return res.status(404).json({
        success: false,
        message: "Contact message not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Contact message updated successfully.",
    });
  } catch (error) {
    next(error);
  }
};
