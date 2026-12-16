import crypto from "crypto";
import jwt from "jsonwebtoken";
import AdminConfig from "../models/AdminConfig.js";
import { ALLOWED_UNITS } from "../models/Report.js";
import { getJwtSecret } from "../utils/jwtSecret.js";

function normalizePhone(raw) {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\s\-().]/g, "").trim();
}

function isValidPhone(normalized) {
  return /^\+?[0-9]{7,18}$/.test(normalized);
}

function constantTimeMatch(a, b) {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function hashPhone(normalized) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(normalized, salt, 64).toString("hex");
  return { salt, hash };
}

function verifyHashedPhone(normalized, salt, expectedHashHex) {
  const derived = crypto.scryptSync(normalized, salt, 64);
  const expected = Buffer.from(expectedHashHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export const getAdminStatus = async (req, res) => {
  try {
    const envPhone = normalizePhone(process.env.ADMIN_PHONE || "");
    if (envPhone) {
      return res.status(200).json({ configured: true, source: "env" });
    }
    const claimed = await AdminConfig.findOne({ key: "admin_phone" }).lean();
    return res.status(200).json({
      configured: Boolean(claimed),
      source: claimed ? "claimed" : "none",
    });
  } catch (error) {
    console.error("ADMIN STATUS ERROR:", error);
    return res.status(500).json({ message: "Unable to check admin status" });
  }
};

export const claimAdminPhone = async (req, res) => {
  try {
    const envPhone = normalizePhone(process.env.ADMIN_PHONE || "");
    if (envPhone) {
      return res
        .status(403)
        .json({ message: "Admin phone is already configured by environment." });
    }

    const existing = await AdminConfig.findOne({ key: "admin_phone" }).lean();
    if (existing) {
      return res
        .status(403)
        .json({ message: "Admin phone has already been claimed." });
    }

    const normalized = normalizePhone(req.body?.phone);
    if (!isValidPhone(normalized)) {
      return res.status(400).json({
        message: "Please enter a valid phone number (7–18 digits).",
      });
    }

    const { salt, hash } = hashPhone(normalized);
    const config = new AdminConfig({
      key: "admin_phone",
      phoneHash: hash,
      phoneSalt: salt,
      updatedAt: new Date(),
    });
    await config.save();

    const token = jwt.sign({ role: "admin" }, getJwtSecret(), {
      expiresIn: "1d",
    });

    return res.status(201).json({
      message: "Admin phone configured successfully",
      token,
      user: {
        role: "admin",
        label: "Property Owner",
      },
    });
  } catch (error) {
    console.error("ADMIN CLAIM ERROR:", error);
    return res.status(500).json({ message: "Failed to claim admin access" });
  }
};

export const login = async (req, res) => {
  try {
    const { role } = req.body || {};

    if (role === "tenant") {
      const unit = typeof req.body?.unit === "string" ? req.body.unit.trim() : "";
      if (!ALLOWED_UNITS.includes(unit)) {
        return res
          .status(400)
          .json({ message: "Please select a valid unit (Tenant 1–10 or General)." });
      }

      const token = jwt.sign({ role: "tenant", unit }, getJwtSecret(), {
        expiresIn: "1d",
      });

      return res.status(200).json({
        message: "Login successful",
        token,
        user: {
          role: "tenant",
          unit,
        },
      });
    }

    if (role === "admin") {
      const entered = normalizePhone(req.body?.phone);
      if (!isValidPhone(entered)) {
        return res.status(400).json({
          message: "Please enter a valid phone number.",
        });
      }

      const envPhone = normalizePhone(process.env.ADMIN_PHONE || "");
      let authorized = false;

      if (envPhone) {
        authorized = constantTimeMatch(entered, envPhone);
      } else {
        const claimed = await AdminConfig.findOne({ key: "admin_phone" }).lean();
        if (!claimed) {
          return res.status(428).json({
            code: "ADMIN_SETUP_REQUIRED",
            message:
              "Admin phone is not configured yet. Complete first-time setup or set ADMIN_PHONE.",
          });
        }
        authorized = verifyHashedPhone(
          entered,
          claimed.phoneSalt,
          claimed.phoneHash
        );
      }

      if (!authorized) {
        return res
          .status(401)
          .json({ message: "Phone number does not match the authorized admin." });
      }

      const token = jwt.sign({ role: "admin" }, getJwtSecret(), {
        expiresIn: "1d",
      });

      return res.status(200).json({
        message: "Login successful",
        token,
        user: {
          role: "admin",
          label: "Property Owner",
        },
      });
    }

    return res.status(400).json({ message: "Invalid login role" });
  } catch (error) {
    console.error("LOGIN ERROR:", error);
    return res.status(500).json({ message: "Server error" });
  }
};
