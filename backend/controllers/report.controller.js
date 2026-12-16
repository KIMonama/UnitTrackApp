import crypto from "crypto";
import Report, {
  ALLOWED_UNITS,
  ALLOWED_REPORT_TYPES,
  ALLOWED_CATEGORIES,
  ALLOWED_URGENCIES,
  ALLOWED_STATUSES,
} from "../models/Report.js";

function generateTicketId(reportType = "maintenance") {
  const chars = crypto.randomBytes(3).toString("hex").toUpperCase();
  const prefix = reportType === "suggestion" ? "SUG" : "UT";
  return `${prefix}-${chars}`;
}

function normalizeReportType(value) {
  return value === "suggestion" ? "suggestion" : "maintenance";
}

function sanitizePhotoData(photoData) {
  if (!photoData) return null;
  if (typeof photoData !== "string") return null;
  if (photoData.length > 3_000_000) {
    throw new Error("Photo attachment exceeds maximum allowed size.");
  }
  const validPattern =
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
  if (!validPattern.test(photoData)) {
    throw new Error("Invalid image format. Use PNG, JPG, WEBP, or GIF.");
  }
  return photoData;
}

export const createReport = async (req, res) => {
  try {
    const unit =
      req.user.role === "tenant" ? req.user.unit : req.body?.unit;

    if (typeof unit !== "string" || !ALLOWED_UNITS.includes(unit)) {
      return res.status(400).json({ message: "Valid unit identifier required." });
    }

    const rawType =
      typeof req.body?.reportType === "string"
        ? req.body.reportType.trim().toLowerCase()
        : "maintenance";
    if (!ALLOWED_REPORT_TYPES.includes(rawType)) {
      return res.status(400).json({ message: "Invalid report type." });
    }
    const reportType = rawType;

    const description =
      typeof req.body?.description === "string"
        ? req.body.description.trim()
        : "";
    if (!description || description.length > 2000) {
      return res.status(400).json({
        message:
          reportType === "suggestion"
            ? "Please enter your suggestion (up to 2000 characters)."
            : "Please provide an issue description (up to 2000 characters).",
      });
    }

    let category = "Suggestion";
    let urgency = "Low";
    let photoData = null;

    if (reportType === "maintenance") {
      category =
        typeof req.body?.category === "string" ? req.body.category.trim() : "";
      if (!ALLOWED_CATEGORIES.includes(category)) {
        return res.status(400).json({ message: "Please select a valid category." });
      }

      urgency =
        typeof req.body?.urgency === "string" ? req.body.urgency.trim() : "";
      if (!ALLOWED_URGENCIES.includes(urgency)) {
        return res.status(400).json({ message: "Please select a valid urgency level." });
      }

      if (req.body?.photoData) {
        photoData = sanitizePhotoData(req.body.photoData);
      }
    }

    const report = new Report({
      reportId: generateTicketId(reportType),
      reportType,
      unit,
      category,
      urgency,
      description,
      photoData,
      status: "Pending",
      archived: false,
      dateSubmitted: new Date(),
      updatedAt: new Date(),
    });

    const saved = await report.save();

    return res.status(201).json({
      message:
        reportType === "suggestion"
          ? "Suggestion submitted"
          : "Maintenance report submitted",
      report: saved,
    });
  } catch (error) {
    console.error("CREATE REPORT ERROR:", error);
    return res.status(400).json({
      message: error.message || "Failed to create report",
    });
  }
};

export const getTenantReports = async (req, res) => {
  try {
    const unit = req.user?.unit;
    if (typeof unit !== "string" || !ALLOWED_UNITS.includes(unit)) {
      return res.status(403).json({ message: "Valid tenant session required." });
    }

    const rawReports = await Report.find({
      unit,
      archived: { $ne: true },
    })
      .sort({ dateSubmitted: -1 })
      .lean();

    const reports = rawReports.map((r) => ({
      ...r,
      reportType: normalizeReportType(r.reportType),
    }));

    return res.status(200).json({
      count: reports.length,
      reports,
    });
  } catch (error) {
    console.error("TENANT REPORTS ERROR:", error);
    return res.status(500).json({ message: "Failed to fetch unit reports" });
  }
};

export const getAdminReports = async (req, res) => {
  try {
    const rawReports = await Report.find({
      archived: { $ne: true },
    })
      .sort({ dateSubmitted: -1 })
      .lean();

    const allReports = rawReports.map((r) => ({
      ...r,
      reportType: normalizeReportType(r.reportType),
    }));

    const maintenanceAll = allReports.filter(
      (r) => r.reportType === "maintenance"
    );
    const suggestionAll = allReports.filter(
      (r) => r.reportType === "suggestion"
    );

    const typeCounts = {
      maintenance: maintenanceAll.length,
      suggestion: suggestionAll.length,
    };

    const typeParam =
      typeof req.query?.type === "string"
        ? req.query.type.trim().toLowerCase()
        : "all";

    if (
      typeParam &&
      typeParam !== "all" &&
      !ALLOWED_REPORT_TYPES.includes(typeParam)
    ) {
      return res.status(400).json({ message: "Invalid report type filter" });
    }

    const scopedByType =
      typeParam === "maintenance"
        ? maintenanceAll
        : typeParam === "suggestion"
        ? suggestionAll
        : allReports;

    const summary = {
      total: scopedByType.length,
      pending: scopedByType.filter((r) => r.status === "Pending").length,
      inProgress: scopedByType.filter((r) => r.status === "In Progress").length,
      resolved: scopedByType.filter((r) => r.status === "Resolved").length,
    };

    const unitFilter =
      typeof req.query?.unit === "string" ? req.query.unit.trim() : "";
    const statusFilter =
      typeof req.query?.status === "string" ? req.query.status.trim() : "";

    let filtered = scopedByType;
    if (unitFilter && unitFilter !== "All") {
      if (!ALLOWED_UNITS.includes(unitFilter)) {
        return res.status(400).json({ message: "Invalid unit filter" });
      }
      filtered = filtered.filter((r) => r.unit === unitFilter);
    }

    if (statusFilter && statusFilter !== "All") {
      if (!ALLOWED_STATUSES.includes(statusFilter)) {
        return res.status(400).json({ message: "Invalid status filter" });
      }
      filtered = filtered.filter((r) => r.status === statusFilter);
    }

    return res.status(200).json({
      summary,
      typeCounts,
      count: filtered.length,
      reports: filtered,
    });
  } catch (error) {
    console.error("ADMIN REPORTS ERROR:", error);
    return res.status(500).json({ message: "Failed to retrieve reports" });
  }
};

export const updateReportStatus = async (req, res) => {
  try {
    const id = typeof req.params?.id === "string" ? req.params.id.trim() : "";
    if (!/^[A-Za-z0-9_-]{3,40}$/.test(id)) {
      return res.status(400).json({ message: "Invalid ticket ID" });
    }

    const status =
      typeof req.body?.status === "string" ? req.body.status.trim() : "";
    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        message: "Status must be Pending, In Progress, or Resolved.",
      });
    }

    const updated = await Report.findOneAndUpdate(
      { reportId: id },
      { status, updatedAt: new Date() },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ message: "Ticket not found" });
    }

    return res.status(200).json({
      message: "Ticket status updated",
      report: updated,
    });
  } catch (error) {
    console.error("UPDATE STATUS ERROR:", error);
    return res.status(500).json({ message: "Failed to update ticket status" });
  }
};

export const deleteReport = async (req, res) => {
  try {
    const id = typeof req.params?.id === "string" ? req.params.id.trim() : "";
    if (!/^[A-Za-z0-9_-]{3,40}$/.test(id)) {
      return res.status(400).json({ message: "Invalid ticket ID" });
    }

    const existing = await Report.findOne({ reportId: id }).lean();
    if (!existing) {
      return res.status(404).json({ message: "Ticket not found" });
    }

    if (existing.status !== "Resolved") {
      return res.status(400).json({
        message: "Only resolved tickets can be removed.",
      });
    }

    await Report.findOneAndDelete({ reportId: id });

    return res.status(200).json({
      message: "Resolved ticket removed",
      reportId: id,
    });
  } catch (error) {
    console.error("DELETE REPORT ERROR:", error);
    return res.status(500).json({ message: "Failed to remove ticket" });
  }
};
