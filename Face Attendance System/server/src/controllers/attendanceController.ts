import { Request, Response, NextFunction } from "express";
import Attendance from "../models/Attendance";
import User from "../models/User";
import Session from "../models/Session";
import Subject from "../models/Subject";
import { AuthRequest } from "../middleware/auth";

/**
 * Mark attendance for a student (User with role 'student')
 */
export const markAttendance = async (
	req: Request,
	res: Response,
	next: NextFunction
): Promise<void> => {
	try {
		const { studentId, confidence, sessionId, subjectId } = req.body;

		if (!studentId || confidence === undefined) {
			res.status(400).json({
				success: false,
				message: "Missing required fields: studentId and confidence",
			});
			return;
		}

		const student = await User.findOne({ _id: studentId, role: "student" });
		if (!student) {
			res.status(404).json({
				success: false,
				message: "Student not found",
			});
			return;
		}

		if (sessionId) {
			const session = await Session.findById(sessionId).select("subject");
			if (session?.subject) {
				const sub = await Subject.findById(session.subject).select("students");
				const enrolledIds = sub?.students ?? [];
				const allowed = enrolledIds.some((s: any) => s.toString() === studentId);
				if (!allowed) {
					res.status(403).json({
						success: false,
						message: "You are not enrolled in this subject. Only students added to this subject can mark attendance.",
					});
					return;
				}
			}
			const existingAttendance = await Attendance.findOne({
				student: student._id,
				session: sessionId,
			});

			if (existingAttendance) {
				res.status(200).json({
					success: true,
					message: "Attendance already recorded for this session",
					data: existingAttendance,
					alreadyMarked: true,
				});
				return;
			}
		} else {
			const startOfDay = new Date();
			startOfDay.setHours(0, 0, 0, 0);
			const endOfDay = new Date();
			endOfDay.setHours(23, 59, 59, 999);

			const existingAttendance = await Attendance.findOne({
				student: student._id,
				timestamp: { $gte: startOfDay, $lte: endOfDay },
			});

			if (existingAttendance) {
				res.status(200).json({
					success: true,
					message: "Attendance already recorded for today",
					data: existingAttendance,
					alreadyMarked: true,
				});
				return;
			}
		}

		const attendance = await Attendance.create({
			student: student._id,
			studentId: student.rollNumber || student._id.toString(),
			name: student.name,
			confidence,
			session: sessionId || undefined,
			subject: subjectId || undefined,
			timestamp: new Date(),
		});

		res.status(201).json({
			success: true,
			data: attendance,
			message: "Attendance marked successfully",
		});
	} catch (error) {
		next(error);
	}
};

/**
 * Get today's attendance
 */
export const getTodayAttendance = async (
	req: Request,
	res: Response,
	next: NextFunction
): Promise<void> => {
	try {
		const startOfDay = new Date();
		startOfDay.setHours(0, 0, 0, 0);
		const endOfDay = new Date();
		endOfDay.setHours(23, 59, 59, 999);

		const attendance = await Attendance.find({
			timestamp: { $gte: startOfDay, $lte: endOfDay },
		})
			.populate("student", "rollNumber name department email")
			.sort({ timestamp: -1 });

		res.status(200).json({
			success: true,
			data: attendance,
			message: "Today's attendance fetched successfully",
		});
	} catch (error) {
		next(error);
	}
};

/**
 * Get attendance by date range
 */
export const getAttendanceByDateRange = async (
	req: Request,
	res: Response,
	next: NextFunction
): Promise<void> => {
	try {
		const { startDate, endDate } = req.query;

		if (!startDate || !endDate) {
			res.status(400).json({
				success: false,
				message: "Missing required query parameters: startDate and endDate",
			});
			return;
		}

		const attendance = await Attendance.find({
			timestamp: {
				$gte: new Date(startDate as string),
				$lte: new Date(endDate as string),
			},
		})
			.populate("student", "rollNumber name department email")
			.sort({ timestamp: -1 });

		res.status(200).json({
			success: true,
			data: attendance,
			message: "Attendance fetched successfully",
		});
	} catch (error) {
		next(error);
	}
};

/**
 * Get attendance for a specific student (all records = marked present).
 * Populates subject and session so student sees subject name and date.
 * Students can only fetch their own attendance; teachers/admins can fetch any student's.
 */
export const getStudentAttendance = async (
	req: AuthRequest,
	res: Response,
	next: NextFunction
): Promise<void> => {
	try {
		const { studentId } = req.params;

		if (!studentId || studentId === "undefined" || studentId === "null") {
			res.status(400).json({
				success: false,
				message: "Invalid student id",
			});
			return;
		}

		// Validate MongoDB ObjectId format (24 hex characters)
		if (!/^[a-fA-F0-9]{24}$/.test(studentId)) {
			res.status(400).json({
				success: false,
				message: "Invalid student id format",
			});
			return;
		}

		// Students may only fetch their own attendance
		if (req.user?.role === "student" && req.user.id !== studentId) {
			res.status(403).json({
				success: false,
				message: "You can only view your own attendance",
			});
			return;
		}

		const attendance = await Attendance.find({ student: studentId })
			.populate("student", "rollNumber name department email")
			.populate("subject", "name code")
			.populate("session", "date startTime endTime")
			.sort({ timestamp: -1 });

		// Every record in this list is a "present" mark; add status for frontend
		const data = attendance.map((doc) => ({
			...doc.toObject(),
			status: "present" as const,
		}));

		res.status(200).json({
			success: true,
			data,
			message: "Student attendance fetched successfully",
		});
	} catch (error) {
		next(error);
	}
};

/**
 * Get attendance statistics
 */
export const getAttendanceStats = async (
	req: Request,
	res: Response,
	next: NextFunction
): Promise<void> => {
	try {
		const startOfDay = new Date();
		startOfDay.setHours(0, 0, 0, 0);
		const endOfDay = new Date();
		endOfDay.setHours(23, 59, 59, 999);

		const totalStudents = await User.countDocuments({ role: "student" });
		const presentToday = await Attendance.countDocuments({
			timestamp: { $gte: startOfDay, $lte: endOfDay },
		});

		const attendanceRate =
			totalStudents > 0
				? ((presentToday / totalStudents) * 100).toFixed(2)
				: "0.00";

		res.status(200).json({
			success: true,
			data: {
				totalStudents,
				presentToday,
				absentToday: totalStudents - presentToday,
				attendanceRate: parseFloat(attendanceRate),
			},
			message: "Attendance statistics fetched successfully",
		});
	} catch (error) {
		next(error);
	}
};

/**
 * Get attendance report (date range, optional subject). Teacher: only their subjects; Admin: all.
 */
export const getAttendanceReport = async (
	req: AuthRequest,
	res: Response,
	next: NextFunction
): Promise<void> => {
	try {
		const { startDate, endDate, subjectId } = req.query;
		if (!startDate || !endDate) {
			res.status(400).json({
				success: false,
				message: "Missing required query parameters: startDate and endDate (YYYY-MM-DD)",
			});
			return;
		}
		const start = new Date(startDate as string);
		const end = new Date(endDate as string);
		end.setHours(23, 59, 59, 999);
		if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) {
			res.status(400).json({
				success: false,
				message: "Invalid date range",
			});
			return;
		}

		const user = req.user;
		if (!user) {
			res.status(401).json({ success: false, message: "Not authorized" });
			return;
		}

		const query: Record<string, unknown> = {
			timestamp: { $gte: start, $lte: end },
		};

		if (user.role === "teacher") {
			const subjectIds = await Subject.find({ teacher: user.id }).distinct("_id");
			if (subjectId && typeof subjectId === "string" && subjectIds.some((id) => id.toString() === subjectId)) {
				query.subject = subjectId;
			} else {
				query.subject = { $in: subjectIds };
			}
		} else if (subjectId && typeof subjectId === "string") {
			query.subject = subjectId;
		}

		const attendance = await Attendance.find(query)
			.populate("student", "name rollNumber email")
			.populate("subject", "name code")
			.populate("session", "date startTime endTime")
			.sort({ timestamp: -1 });

		const uniqueStudents = new Set(attendance.map((a) => (a.student as any)?._id?.toString()).filter(Boolean));

		res.status(200).json({
			success: true,
			data: {
				list: attendance,
				summary: {
					totalRecords: attendance.length,
					uniqueStudents: uniqueStudents.size,
				},
			},
			message: "Report fetched successfully",
		});
	} catch (error) {
		next(error);
	}
};
