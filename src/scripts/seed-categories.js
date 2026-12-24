
import {
  connectDatabase,
  getDatabase,
  closeDatabase,
} from "../config/database.js";

const categories = [
  {
    name: "Wedding",
    slug: "wedding",
    description: "Elegant catering packages for wedding celebrations.",
    isActive: true,
  },
  {
    name: "Birthday",
    slug: "birthday",
    description: "Delicious catering packages for birthday parties.",
    isActive: true,
  },
  {
    name: "Corporate",
    slug: "corporate",
    description: "Professional catering for corporate events and meetings.",
    isActive: true,
  },
  {
    name: "Private",
    slug: "private",
    description: "Special catering packages for private gatherings.",
    isActive: true,
  },
];

const main = async () => {
  let connected = false;

  try {
    await connectDatabase();
    connected = true;

    const database = getDatabase();
    const collection = database.collection("categories");

    for (const category of categories) {
      await collection.updateOne(
        { slug: category.slug },
        {
          $setOnInsert: {
            ...category,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
        { upsert: true }
      );

      console.log(`Category ready: ${category.name}`);
    }

    console.log("Category seeding completed successfully!");
  } catch (error) {
    console.error("Category seeding failed:", error.message);
    process.exitCode = 1;
  } finally {
    if (connected) {
      await closeDatabase();
    }
  }
};

main();
