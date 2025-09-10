import express from "express";
import {
  registerUser,
  loginUser,
  getProfile,
  updateProfile,
  changePassword,
} from "../controller/authController";
// import { authenticateToken } from "../middleware/auth";

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
// router.get("/profile", authenticateToken, getProfile);
// router.put("/profile", authenticateToken, updateProfile);
// router.put("/change-password", authenticateToken, changePassword);

export default router;
