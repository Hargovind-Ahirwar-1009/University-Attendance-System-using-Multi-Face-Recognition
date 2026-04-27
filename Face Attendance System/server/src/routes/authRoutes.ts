import express from "express";
import {
	registerTeacher,
	registerStudent,
	login,
	getMe,
	logout,
} from "../controllers/authController";
import { protect } from "../middleware/auth";

const router = express.Router();

router.post("/register/teacher", registerTeacher);
router.post("/register/student", registerStudent);
router.post("/login", login);
router.get("/me", protect, getMe);
router.post("/logout", logout);

export default router;
