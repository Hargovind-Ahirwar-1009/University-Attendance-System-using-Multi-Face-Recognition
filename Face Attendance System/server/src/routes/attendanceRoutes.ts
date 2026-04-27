import express from "express";
import {
	markAttendance,
	getTodayAttendance,
	getAttendanceByDateRange,
	getStudentAttendance,
	getAttendanceStats,
	getAttendanceReport,
} from "../controllers/attendanceController";
import { protect, restrictTo } from "../middleware/auth";

const router = express.Router();

router.post("/", markAttendance);
router.get("/today", getTodayAttendance);
router.get("/range", getAttendanceByDateRange);
router.get("/report", protect, restrictTo("teacher", "admin"), getAttendanceReport);
router.get("/student/:studentId", protect, getStudentAttendance);
router.get("/stats", getAttendanceStats);

export default router;
