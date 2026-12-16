import express from "express";
import { requireAdmin } from "../middleware/auth.middleware.js";
import {
  createReport,
  getAdminReports,
  getTenantReports,
  updateReportStatus,
  deleteReport,
} from "../controllers/report.controller.js";

const router = express.Router();

router.post("/", createReport);
router.get("/tenant", getTenantReports);
router.get("/admin", requireAdmin, getAdminReports);
router.patch("/:id", requireAdmin, updateReportStatus);
router.delete("/:id", requireAdmin, deleteReport);

export default router;
