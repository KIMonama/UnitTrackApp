import crypto from "crypto";
import Report, {
  ALLOWED_UNITS,
  ALLOWED_CATEGORIES,
  ALLOWED_URGENCIES,
  ALLOWED_STATUSES,
} from "../models/Report.js";

function generateTicketId() {
  const chars = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `UT-${chars}`;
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

    const category =
      typeof req.body?.category === "string" ? req.body.category.trim() : "";
    if (!ALLOWED_CATEGORIES.includes(category)) {
      return res.status(400).json({ message: "Please select a valid category." });
    }

    const urgency =
      typeof req.body?.urgency === "string" ? req.body.urgency.trim() : "";
    if (!ALLOWED_URGENCIES.includes(urgency)) {
      return res.status(400).json({ message: "Please select a valid urgency level." });
    }

    const description =
      typeof req.body?.description === "string"
        ? req.body.description.trim()
        : "";
    if (!description || description.length > 2000) {
      return res.status(400).json({
        message: "Please provide an issue description (up to 2000 characters).",
      });
    }

    let photoData = null;
    if (req.body?.photoData) {
      photoData = sanitizePhotoData(req.body.photoData);
    }

    const report = new Report({
      reportId: generateTicketId(),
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
      message: "Maintenance report submitted",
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

    const reports = await Report.find({
      unit,
      archived: { $ne: true },
    })
      .sort({ dateSubmitted: -1 })
      .lean();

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
    const allReports = await Report.find({
      archived: { $ne: true },
    })
      .sort({ dateSubmitted: -1 })
      .lean();

    const summary = {
      total: allReports.length,
      pending: allReports.filter((r) => r.status === "Pending").length,
      inProgress: allReports.filter((r) => r.status === "In Progress").length,
      resolved: allReports.filter((r) => r.status === "Resolved").length,
    };

    const unitFilter =
      typeof req.query?.unit === "string" ? req.query.unit.trim() : "";
    const statusFilter =
      typeof req.query?.status === "string" ? req.query.status.trim() : "";

    let filtered = allReports;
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
