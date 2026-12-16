import mongoose from "mongoose";

export const ALLOWED_UNITS = [
  "Tenant 1",
  "Tenant 2",
  "Tenant 3",
  "Tenant 4",
  "Tenant 5",
  "Tenant 6",
  "Tenant 7",
  "Tenant 8",
  "Tenant 9",
  "Tenant 10",
  "General",
];

export const ALLOWED_REPORT_TYPES = ["maintenance", "suggestion"];

export const ALLOWED_CATEGORIES = [
  "Plumbing",
  "Electrical",
  "Structural/Doors",
  "Appliances",
  "Security/Gate",
  "Other",
];

export const ALLOWED_URGENCIES = ["Low", "Medium", "Urgent"];

export const ALLOWED_STATUSES = ["Pending", "In Progress", "Resolved"];

const reportSchema = new mongoose.Schema({
  reportId: { type: String, required: true, unique: true },
  reportType: {
    type: String,
    required: true,
    enum: ALLOWED_REPORT_TYPES,
    default: "maintenance",
  },
  unit: {
    type: String,
    required: true,
    enum: ALLOWED_UNITS,
  },
  category: {
    type: String,
    required: true,
    enum: [...ALLOWED_CATEGORIES, "Suggestion"],
    default: "Other",
  },
  urgency: {
    type: String,
    enum: ALLOWED_URGENCIES,
    default: "Low",
  },
  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 2000,
  },
  photoData: {
    type: String,
    default: null,
  },
  status: {
    type: String,
    required: true,
    enum: ALLOWED_STATUSES,
    default: "Pending",
  },
  archived: {
    type: Boolean,
    default: false,
  },
  dateSubmitted: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

const Report = mongoose.model("Report", reportSchema);
export default Report;
