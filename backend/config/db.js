import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import fs from "fs";
import path from "path";

const inMemoryData = {
  Report: [],
  AdminConfig: [],
};

// Normalize legacy sample reports if present in backend/data/reports.json
function normalizeLegacyReport(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (raw.unit && raw.status && ["Pending", "In Progress", "Resolved"].includes(raw.status)) {
    return {
      ...raw,
      reportType: raw.reportType === "suggestion" ? "suggestion" : "maintenance",
    };
  }
  const statusMap = {
    NEW: "Pending",
    Seen: "In Progress",
    Done: "Resolved",
  };
  const urgencyMap = {
    low: "Low",
    medium: "Medium",
    high: "Urgent",
    emergency: "Urgent",
  };
  const categoryMap = {
    Doors: "Structural/Doors",
    Cleaning: "Other",
    Noise: "Other",
  };
  const unitMatch = String(raw.unitLabel || "").match(/\d+/);
  const unitNum = unitMatch ? Math.min(Math.max(parseInt(unitMatch[0], 10), 1), 10) : null;
  const isSuggestion =
    raw.reportType === "suggestion" ||
    String(raw.role || "").toLowerCase() === "suggestions";

  return {
    _id: raw._id || Array.from({ length: 24 }, () => Math.floor(Math.random() * 16).toString(16)).join(""),
    reportId: raw.reportId || `${isSuggestion ? "SUG" : "UT"}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
    reportType: isSuggestion ? "suggestion" : "maintenance",
    unit: unitNum ? `Tenant ${unitNum}` : "General",
    category: isSuggestion
      ? "Suggestion"
      : categoryMap[raw.category] ||
        (["Plumbing", "Electrical", "Structural/Doors", "Appliances", "Security/Gate", "Other"].includes(raw.category)
          ? raw.category
          : "Other"),
    urgency: urgencyMap[String(raw.urgency || "").toLowerCase()] || "Low",
    description: raw.description || "Maintenance issue reported",
    photoData: raw.photoData || null,
    status: statusMap[raw.status] || "Pending",
    archived: Boolean(raw.archived),
    dateSubmitted: raw.dateSubmitted || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

// Safely load initial data from JSON fallback only when MONGO_URI is absent
try {
  const reportsPath = path.resolve("backend/data/reports.json");
  const adminConfigPath = path.resolve("backend/data/adminconfigs.json");

  if (fs.existsSync(reportsPath)) {
    const parsed = JSON.parse(fs.readFileSync(reportsPath, "utf-8"));
    if (Array.isArray(parsed)) {
      inMemoryData.Report = parsed
        .map(normalizeLegacyReport)
        .filter(Boolean)
        .slice(0, 12);
    }
  }
  if (fs.existsSync(adminConfigPath)) {
    inMemoryData.AdminConfig = JSON.parse(fs.readFileSync(adminConfigPath, "utf-8"));
  }
} catch (e) {
  console.warn("[UnitTrack DB] Failed to load fallback JSON data:", e.message);
}

function matchQuery(item, query) {
  if (!query) return true;
  for (const [key, value] of Object.entries(query)) {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      if ("$ne" in value) {
        if (item[key] === value.$ne) return false;
        continue;
      }
      if ("$in" in value && Array.isArray(value.$in)) {
        if (!value.$in.includes(item[key])) return false;
        continue;
      }
      continue;
    }
    if (item[key] !== value) {
      if (value && typeof value === "object" && value.toString) {
        if (item[key]?.toString() !== value.toString()) {
          return false;
        }
      } else {
        return false;
      }
    }
  }
  return true;
}

class MockQuery {
  constructor(items, isSingle = false) {
    this._items = items;
    this._isSingle = isSingle;
    this._sortSpec = null;
  }
  select() {
    return this;
  }
  lean() {
    return this;
  }
  sort(spec) {
    this._sortSpec = spec;
    return this;
  }
  async exec() {
    if (this._isSingle) {
      return this._items;
    }
    const list = [...this._items];
    if (this._sortSpec && typeof this._sortSpec === "object") {
      const [[field, dir]] = Object.entries(this._sortSpec);
      list.sort((a, b) => {
        const av = new Date(a[field] || 0).getTime();
        const bv = new Date(b[field] || 0).getTime();
        return dir === -1 ? bv - av : av - bv;
      });
    }
    return list;
  }
  then(onFulfilled, onRejected) {
    return this.exec().then(onFulfilled, onRejected);
  }
  catch(onRejected) {
    return this.exec().catch(onRejected);
  }
}

function persistCollection(modelName) {
  try {
    const dirPath = path.resolve("backend/data");
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
    const filePath = path.join(dirPath, `${modelName.toLowerCase()}s.json`);
    fs.writeFileSync(
      filePath,
      JSON.stringify(inMemoryData[modelName] || [], null, 2),
      "utf-8"
    );
  } catch (err) {
    console.warn("[UnitTrack DB] Failed to persist fallback data:", err.message);
  }
}

class MockModel {
  static modelName = "";

  constructor(data) {
    Object.assign(this, data);
    if (!this._id) {
      this._id = Array.from({ length: 24 }, () =>
        Math.floor(Math.random() * 16).toString(16)
      ).join("");
    }
    if (this.constructor.modelName === "Report") {
      if (!this.status) this.status = "Pending";
      if (!this.dateSubmitted) this.dateSubmitted = new Date().toISOString();
      if (!this.updatedAt) this.updatedAt = new Date().toISOString();
      if (this.archived === undefined) this.archived = false;
    }
  }

  async save() {
    if (!inMemoryData[this.constructor.modelName]) {
      inMemoryData[this.constructor.modelName] = [];
    }
    const list = inMemoryData[this.constructor.modelName];
    const doc = JSON.parse(JSON.stringify(this));

    const index = list.findIndex((item) => item._id === doc._id);
    if (index >= 0) {
      list[index] = doc;
    } else {
      list.push(doc);
    }

    persistCollection(this.constructor.modelName);
    return doc;
  }

  static find(query = {}) {
    const list = inMemoryData[this.modelName] || [];
    const results = list.filter((item) => matchQuery(item, query));
    return new MockQuery(results, false);
  }

  static findOne(query = {}) {
    const list = inMemoryData[this.modelName] || [];
    const result = list.find((item) => matchQuery(item, query));
    return new MockQuery(result || null, true);
  }

  static findOneAndUpdate(query, update) {
    const list = inMemoryData[this.modelName] || [];
    const index = list.findIndex((item) => matchQuery(item, query));
    if (index >= 0) {
      const item = list[index];
      const updateData = update.$set ? update.$set : update;
      Object.assign(item, updateData);
      persistCollection(this.modelName);
      return new MockQuery(item, true);
    }
    return new MockQuery(null, true);
  }

  static findOneAndDelete(query) {
    const list = inMemoryData[this.modelName] || [];
    const index = list.findIndex((item) => matchQuery(item, query));
    if (index >= 0) {
      const [removed] = list.splice(index, 1);
      persistCollection(this.modelName);
      return new MockQuery(removed, true);
    }
    return new MockQuery(null, true);
  }
}

const registeredModels = {};

function installMockMongoose() {
  mongoose.model = function (name) {
    if (registeredModels[name]) {
      return registeredModels[name];
    }
    const NewModel = class extends MockModel {
      static modelName = name;
    };
    registeredModels[name] = NewModel;
    return NewModel;
  };
  mongoose.connect = async () => mongoose;
}

if (!process.env.MONGO_URI) {
  console.log("[UnitTrack DB] No MONGO_URI detected; using local fallback store.");
  installMockMongoose();
}

export const connectDB = async () => {
  if (process.env.MONGO_URI) {
    try {
      console.log("[UnitTrack DB] Connecting to MongoDB...");
      await mongoose.connect(process.env.MONGO_URI);
      console.log("[UnitTrack DB] MongoDB connected successfully.");
      return;
    } catch (error) {
      console.error("[UnitTrack DB] MongoDB connection failed:", error.message);
      console.log("[UnitTrack DB] Falling back to local JSON store...");
    }
  }
  installMockMongoose();
};
