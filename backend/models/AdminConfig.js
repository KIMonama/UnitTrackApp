import mongoose from "mongoose";

const adminConfigSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  phoneHash: { type: String, required: true },
  phoneSalt: { type: String, required: true },
  updatedAt: { type: Date, default: Date.now },
});

const AdminConfig = mongoose.model("AdminConfig", adminConfigSchema);
export default AdminConfig;
