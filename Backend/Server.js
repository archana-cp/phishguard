const path = require("path");

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

// Load .env relative to THIS file, so `node Backend/Server.js` also works when
// the terminal is opened in the repository root.
require("dotenv").config({ path: path.join(__dirname, ".env") });

const connectDB = require("./Config/db");

const analyzeRoutes = require("./Routes/analyzeRoutes");
const authRoutes = require("./Routes/authRoutes");
const historyRoutes = require("./Routes/historyRoutes");
const dashboardRoutes = require("./Routes/dashboardRoutes");

// Fail fast with a clear message instead of a confusing Mongoose error.
if (!process.env.MONGO_URI) {
  console.error(
    "Missing MONGO_URI. Create Backend/.env (see Backend/.env.example)."
  );
  process.exit(1);
}

if (!process.env.JWT_SECRET) {
  console.error(
    "Missing JWT_SECRET. Create Backend/.env (see Backend/.env.example)."
  );
  process.exit(1);
}

const app = express();

// CORS is open in development so the Vite dev server (5173/5174) and Postman
// can both call the API. Tighten this to your real domain before deploying.
app.use(cors());
app.use(express.json({ limit: "100kb" }));
app.disable("x-powered-by");

// Home route
app.get("/", (req, res) => {
  res.send("Welcome to the PhishGuard API. Try GET /api/health");
});

// Health check route (includes the database name for easier debugging)
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "PhishGuard backend is running!",
    database:
      mongoose.connection.readyState === 1
        ? mongoose.connection.name
        : "not connected"
  });
});

// Feature routes
app.use("/api/auth", authRoutes);
app.use("/api", analyzeRoutes);
app.use("/api/history", historyRoutes);
app.use("/api/dashboard", dashboardRoutes);

// Unknown route -> JSON 404
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
});

// Central error handler: bad JSON and unexpected errors both return JSON.
app.use((error, req, res, next) => {
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON in request body."
    });
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request body is too large."
    });
  }

  console.error("Unhandled error:", error);
  return res.status(500).json({
    success: false,
    message: "Internal server error."
  });
});

const PORT = Number(process.env.PORT) || 5000;

const startServer = async () => {
  try {
    await connectDB();

    const server = app.listen(PORT, () => {
      console.log(`PhishGuard API running at http://localhost:${PORT}`);
    });

    const shutdown = (signal) => {
      console.log(`\n${signal} received. Closing server...`);
      server.close(async () => {
        await mongoose.disconnect();
        console.log("MongoDB connection closed. Bye!");
        process.exit(0);
      });
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
