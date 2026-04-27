import axios from "axios";
import { Student, AttendanceRecord, ApiResponse } from "../types";

const API_BASE_URL = "/api";

/**
 * Fetch all registered students from the backend
 */
export const fetchStudents = async (): Promise<Student[]> => {
	try {
		const response = await axios.get<ApiResponse<Student[]>>(
			`${API_BASE_URL}/students`,
		);

		if (response.data.success && response.data.data) {
			return response.data.data;
		}

		throw new Error(response.data.message || "Failed to fetch students");
	} catch (error) {
		if (axios.isAxiosError(error)) {
			throw new Error(
				error.response?.data?.message ||
					error.message ||
					"Network error while fetching students",
			);
		}
		throw error;
	}
};

export type MarkAttendanceResult = { record: AttendanceRecord; alreadyMarked: boolean };

/**
 * Mark attendance for a student.
 * Resolves on 201 (marked) or 200 (already marked); server no longer returns 409.
 */
export const markAttendance = async (
	studentId: string,
	confidence: number,
	sessionId?: string,
	subjectId?: string,
): Promise<MarkAttendanceResult> => {
	try {
		const response = await axios.post<ApiResponse<AttendanceRecord> & { alreadyMarked?: boolean }>(
			`${API_BASE_URL}/attendance`,
			{ 
				studentId, 
				confidence,
				...(sessionId && { sessionId }),
				...(subjectId && { subjectId }),
			},
		);

		if (response.data.success && response.data.data) {
			return {
				record: response.data.data,
				alreadyMarked: response.data.alreadyMarked ?? false,
			};
		}

		throw new Error(response.data.message || "Failed to mark attendance");
	} catch (error) {
		if (axios.isAxiosError(error) && error.response?.status === 409) {
			const data = (error.response?.data as ApiResponse<AttendanceRecord>)?.data;
			if (data) return { record: data, alreadyMarked: true };
		}
		if (axios.isAxiosError(error)) {
			throw new Error(
				error.response?.data?.message ||
					error.message ||
					"Network error while marking attendance",
			);
		}
		throw error;
	}
};

/**
 * Get today's attendance records
 */
export const getTodayAttendance = async (): Promise<AttendanceRecord[]> => {
	try {
		const response = await axios.get<ApiResponse<AttendanceRecord[]>>(
			`${API_BASE_URL}/attendance/today`,
		);

		if (response.data.success && response.data.data) {
			return response.data.data;
		}

		throw new Error(response.data.message || "Failed to fetch attendance");
	} catch (error) {
		if (axios.isAxiosError(error)) {
			throw new Error(
				error.response?.data?.message ||
					error.message ||
					"Network error while fetching attendance",
			);
		}
		throw error;
	}
};

/**
 * Health check for API
 */
export const checkApiHealth = async (): Promise<boolean> => {
	try {
		const response = await axios.get(`${API_BASE_URL}/health`);
		return response.status === 200;
	} catch (error) {
		return false;
	}
};
