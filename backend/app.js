import express from "express";
import cors from "cors";
import path from "path";

import authRoutes from "./routes/auth.routes.js";
import reportRoutes from "./routes/report.routes.js";

import { verifyToken } from "./middleware/auth.middleware.js";

const app = express();

// Restrict CORS to same-origin (no wildcard on authenticated routes)
app.use(cors({ origin: false }));
app.use(express.json({ limit: "4mb" }));

// API Routes
app.use("/api/reports", verifyToken, reportRoutes);
app.use("/api/auth", authRoutes);

// Serve frontend static assets
const frontendPath = path.join(process.cwd(), "frontend");
app.use(express.static(frontendPath));

// Fallback to entry page
app.get(/^\/(?!api).*/, (req, res) => {
  res.sendFile(path.join(frontendPath, "index.html"));
});

export default app;
