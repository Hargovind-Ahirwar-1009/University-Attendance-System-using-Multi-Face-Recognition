import { Request, Response, NextFunction } from "express";
import User from "../models/User";
import { AuthRequest } from "../middleware/auth";

/**
 * Get all students (Users with role 'student')
 */
export const getAllStudents = async (
	req: Request,
	res: Response,
	next: NextFunction
): Promise<void> => {
	try {
		const students = await User.find({ role: "student" })
			.select("-password -__v")
			.sort({ createdAt: -1 });

		res.status(200).json({
			success: true,
			data: students,
			message: "Students fetched successfully",
		});
	} catch (error) {
		next(error);
	}
};

/**
 * Get a single student by ID
 */
export const getStudentById = async (
	req: Request,
	res: Response,
	next: NextFunction
): Promise<void> => {
	try {
		const { id } = req.params;
		const student = await User.findOne({ _id: id, role: "student" }).select("-password -__v");

		if (!student) {
			res.status(404).json({
				success: false,
				message: "Student not found",
			});
			return;
		}

		res.status(200).json({
			success: true,
			data: student,
			message: "Student fetched successfully",
		});
	} catch (error) {
		next(error);
	}
};

/**
 * Create a new student (User with role 'student') — admin only.
 * Can create without face descriptor; face can be enrolled later.
 */
export const createStudent = async (
	req: Request,
	res: Response,
	next: NextFunction
): Promise<void> => {
	try {
		const { rollNumber, name, email, password, phone, semester, enrollmentYear, department, faceDescriptor } = req.body;

		if (!rollNumber || !name || !email || !password) {
			res.status(400).json({
				success: false,
				message: "Missing required fields: rollNumber, name, email, password",
			});
			return;
		}

		const roll = (rollNumber as string).toUpperCase();
		const existing = await User.findOne({
			$or: [{ email }, { rollNumber: roll }],
		});

		if (existing) {
			res.status(409).json({
				success: false,
				message: "A user with this email or roll number already exists",
			});
			return;
		}

		const payload: Record<string, unknown> = {
			rollNumber: roll,
			name,
			email,
			password,
			phone: phone || undefined,
			semester: semester != null ? Number(semester) : undefined,
			enrollmentYear: enrollmentYear != null ? Number(enrollmentYear) : undefined,
			department: department || "General",
			role: "student",
		};

		if (faceDescriptor && Array.isArray(faceDescriptor) && faceDescriptor.length === 128) {
			payload.faceDescriptor = faceDescriptor;
		}

		const student = await User.create(payload);

		res.status(201).json({
			success: true,
			data: student,
			message: "Student created successfully",
		});
	} catch (error) {
		next(error);
	}
};

/**
 * Update a student (User with role 'student')
 */
export const updateStudent = async (
	req: Request,
	res: Response,
	next: NextFunction
): Promise<void> => {
	try {
		const { id } = req.params;
		const updates = { ...req.body };
		delete updates._id;
		delete updates.createdAt;
		delete updates.updatedAt;
		delete updates.role;
		delete updates.password;

		const student = await User.findOneAndUpdate(
			{ _id: id, role: "student" },
			{ $set: updates },
			{ new: true, runValidators: true }
		);

		if (!student) {
			res.status(404).json({
				success: false,
				message: "Student not found",
			});
			return;
		}

		res.status(200).json({
			success: true,
			data: student,
			message: "Student updated successfully",
		});
	} catch (error) {
		next(error);
	}
};

/**
 * Register/update face descriptor for a student — admin only
 */
const MAX_PROFILE_PHOTO_CHARS = 3_500_000; // ~2.5MB base64 data URL upper bound

export const registerFace = async (
	req: AuthRequest,
	res: Response,
	next: NextFunction
): Promise<void> => {
	try {
		const { id } = req.params;
		const { faceDescriptor, photo } = req.body;

		if (!faceDescriptor || !Array.isArray(faceDescriptor) || faceDescriptor.length !== 128) {
			res.status(400).json({
				success: false,
				message: "Invalid face descriptor. Must be an array of 128 numbers",
			});
			return;
		}

		const update: Record<string, unknown> = { faceDescriptor };

		if (photo !== undefined) {
			if (photo === null || photo === "") {
				update.photo = null;
			} else if (typeof photo === "string") {
				if (photo.length > MAX_PROFILE_PHOTO_CHARS) {
					res.status(400).json({
						success: false,
						message: "Profile photo is too large. Use a smaller image.",
					});
					return;
				}
				if (!photo.startsWith("data:image/")) {
					res.status(400).json({
						success: false,
						message: "Profile photo must be a base64 image (data URL).",
					});
					return;
				}
				update.photo = photo;
			} else {
				res.status(400).json({
					success: false,
					message: "Invalid profile photo format.",
				});
				return;
			}
		}

		const student = await User.findOneAndUpdate(
			{ _id: id, role: "student" },
			update,
			{ new: true, runValidators: true }
		);

		if (!student) {
			res.status(404).json({
				success: false,
				message: "Student not found",
			});
			return;
		}

		res.status(200).json({
			success: true,
			data: student,
			message: "Face descriptor registered successfully",
		});
	} catch (error) {
		next(error);
	}
};

/**
 * Delete a student (User with role 'student')
 */
export const deleteStudent = async (
	req: Request,
	res: Response,
	next: NextFunction
): Promise<void> => {
	try {
		const { id } = req.params;
		const student = await User.findOneAndDelete({ _id: id, role: "student" });

		if (!student) {
			res.status(404).json({
				success: false,
				message: "Student not found",
			});
			return;
		}

		res.status(200).json({
			success: true,
			message: "Student deleted successfully",
		});
	} catch (error) {
		next(error);
	}
};
