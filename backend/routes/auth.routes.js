import express from "express";
import {
  login,
  getAdminStatus,
  claimAdminPhone,
} from "../controllers/auth.controller.js";

const router = express.Router();

router.post("/login", login);
router.get("/admin-status", getAdminStatus);
router.post("/admin-claim", claimAdminPhone);

export default router;
