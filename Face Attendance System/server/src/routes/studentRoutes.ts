import express from "express";
import {
	getAllStudents,
	getStudentById,
	createStudent,
	updateStudent,
	deleteStudent,
	registerFace,
} from "../controllers/studentController";
import { protect, restrictTo } from "../middleware/auth";

const router = express.Router();

// Teachers and admins need to list students (e.g. add students to a subject)
router.get("/", protect, restrictTo("admin", "teacher"), getAllStudents);
router.get("/:id", protect, getStudentById);
router.post("/", protect, restrictTo("admin"), createStudent);
router.put("/:id", protect, restrictTo("admin"), updateStudent);
router.put("/:id/face", protect, restrictTo("admin"), registerFace);
router.delete("/:id", protect, restrictTo("admin"), deleteStudent);

export default router;
