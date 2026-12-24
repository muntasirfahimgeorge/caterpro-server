
import { env } from "./config/env.js";
import {
  connectDatabase,
  closeDatabase,
} from "./config/database.js";

let server;

const startServer = async () => {
  try {
    await connectDatabase();

    const { default: app } = await import("./app.js");

    server = app.listen(env.PORT, () => {
      console.log("-------------------------------------");
      console.log("       CATERPRO API SERVER");
      console.log("-------------------------------------");
      console.log(`Environment: ${env.NODE_ENV}`);
      console.log(`Server URL: http://localhost:${env.PORT}`);
      console.log(`Health URL: http://localhost:${env.PORT}/api/health`);
      console.log("-------------------------------------");
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

const shutdown = async (signal) => {
  console.log(`\n${signal} received. Closing server...`);

  if (server) {
    server.close(async () => {
      await closeDatabase();
      console.log("Server closed successfully.");
      process.exit(0);
    });
  } else {
    await closeDatabase();
    process.exit(0);
  }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer();
