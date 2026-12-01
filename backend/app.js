const express = require("express");
const cors = require("cors");
const { isDbConnected } = require("./db");
const authRoutes = require("./routes/auth");
const projectRoutes = require("./routes/projects");
const invitationRoutes = require("./routes/invitations");
const fileRoutes = require("./routes/files");
const telemetryRoutes = require("./routes/telemetry");

function createApp() {
  const app = express();

  app.use(
    cors({
      origin: process.env.CORS_ORIGIN || ["http://localhost:3000", "http://127.0.0.1:3000"],
      credentials: true,
    })
  );
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      dbConnected: isDbConnected(),
      timestamp: new Date().toISOString(),
    });
  });

  // Guard API routes when DB is disconnected
  app.use("/api", (req, res, next) => {
    if (req.path === "/health") return next();
    if (!isDbConnected()) {
      return res.status(503).json({
        error: "DATABASE_UNAVAILABLE",
        message: "Local MongoDB is not connected. Please start mongod on port 27017.",
      });
    }
    next();
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/projects", projectRoutes);
  app.use("/api/invitations", invitationRoutes);
  app.use("/api/projects/:projectId/files", fileRoutes);
  app.use("/api/projects/:projectId", telemetryRoutes);

  // Error handler
  app.use((err, _req, res, _next) => {
    if (err?.code === 11000) {
      return res.status(409).json({
        error: "DUPLICATE_KEY",
        message: "A record with that unique value already exists.",
      });
    }
    console.error("[DevSync API Error]", err);
    res.status(err.status || 500).json({
      error: "INTERNAL_ERROR",
      message: err.message || "Unexpected server error.",
    });
  });

  return app;
}

module.exports = { createApp };
