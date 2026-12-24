import { getDatabase } from "../../config/database.js";

export const createNotification = async ({
  userId,
  type,
  title,
  message,
  link = "/",
  metadata = {},
}) => {
  try {
    if (!userId || !title || !message) return;

    await getDatabase().collection("notifications").insertOne({
      userId,
      type,
      title,
      message,
      link,
      metadata,
      isRead: false,
      createdAt: new Date(),
    });
  } catch (error) {
    console.error("Notification creation failed:", error.message);
  }
};