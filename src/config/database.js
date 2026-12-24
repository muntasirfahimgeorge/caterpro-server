import dns from "node:dns";
import { MongoClient } from "mongodb";
import { env } from "./env.js";

dns.setServers(["8.8.8.8", "8.8.4.4"]);

const client = new MongoClient(env.MONGODB_URI);

let database;

const createDatabaseIndexes = async () => {
  await Promise.all([
    database.collection("managerProfiles").createIndex(
      { userId: 1 },
      { unique: true }
    ),

    database.collection("categories").createIndex(
      { slug: 1 },
      { unique: true }
    ),

    database.collection("packages").createIndex({
      managerId: 1,
      isActive: 1,
      createdAt: -1,
    }),

    database.collection("packages").createIndex({
      categoryId: 1,
      isActive: 1,
    }),

    database.collection("packages").createIndex({
      pricePerPerson: 1,
    }),

    database.collection("packages").createIndex({
      name: "text",
      description: "text",
    }),

    database.collection("bookings").createIndex({
      customerId: 1,
      createdAt: -1,
    }),

    database.collection("bookings").createIndex({
      managerId: 1,
      status: 1,
      eventDate: 1,
    }),

    database.collection("bookings").createIndex({
      status: 1,
      paymentStatus: 1,
    }),

    database.collection("payments").createIndex(
      { transactionId: 1 },
      {
        unique: true,
        partialFilterExpression: {
          transactionId: { $type: "string" },
        },
      }
    ),

    database.collection("payments").createIndex({
      bookingId: 1,
      createdAt: -1,
    }),

    database.collection("payments").createIndex(
      { bookingId: 1 },
      {
        unique: true,
        partialFilterExpression: {
          status: "pending",
        },
      }
    ),

    database.collection("notifications").createIndex({
      userId: 1,
      isRead: 1,
      createdAt: -1,
    }),

    database.collection("reviews").createIndex({
      packageId: 1,
      createdAt: -1,
    }),
  ]);

  console.log("Database indexes created successfully!");
};

export const connectDatabase = async () => {
  try {
    await client.connect();

    database = client.db(env.DB_NAME);

    await database.command({ ping: 1 });

    console.log("MongoDB connected successfully!");
    console.log(`Database: ${env.DB_NAME}`);

    await createDatabaseIndexes();
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
};

export const getDatabase = () => {
  if (!database) {
    throw new Error("Database is not connected yet.");
  }

  return database;
};

export const getMongoClient = () => {
  return client;
};

export const closeDatabase = async () => {
  await client.close();
  console.log("MongoDB connection closed.");
};