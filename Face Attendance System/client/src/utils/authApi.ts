import axios from "axios";

/**
 * Auth API Interface
 */
export interface LoginCredentials {
	email: string;
	password: string;
}

export interface RegisterTeacherData {
	name: string;
	email: string;
	password: string;
	department: string;
	phone?: string;
}

export interface RegisterStudentData {
	name: string;
	email: string;
	password: string;
	rollNumber: string;
	phone?: string;
	semester: number;
	enrollmentYear?: number;
}

export interface User {
	_id: string;
	id?: string;
	name: string;
	email: string;
	role: "teacher" | "student" | "admin";
	teacherId?: string;
	studentId?: string;
	rollNumber?: string;
	department?: string;
	phone?: string;
	semester?: number;
	enrollmentYear?: number;
}

export interface AuthResponse {
	success: boolean;
	token: string;
	data: User;
	message: string;
}

const API_BASE_URL = "/api";

// Configure axios to send cookies
axios.defaults.withCredentials = true;

/**
 * Register a new teacher
 */
export const registerTeacher = async (
	data: RegisterTeacherData,
): Promise<AuthResponse> => {
	try {
		const response = await axios.post<AuthResponse>(
			`${API_BASE_URL}/auth/register/teacher`,
			data,
		);
		return response.data;
	} catch (error) {
		if (axios.isAxiosError(error) && error.response) {
			throw new Error(error.response.data.message || "Registration failed");
		}
		throw error;
	}
};

/**
 * Register a new student
 */
export const registerStudent = async (
	data: RegisterStudentData,
): Promise<AuthResponse> => {
	try {
		const response = await axios.post<AuthResponse>(
			`${API_BASE_URL}/auth/register/student`,
			data,
		);
		return response.data;
	} catch (error) {
		if (axios.isAxiosError(error) && error.response) {
			throw new Error(error.response.data.message || "Registration failed");
		}
		throw error;
	}
};

/**
 * Login user
 */
export const login = async (
	credentials: LoginCredentials,
): Promise<AuthResponse> => {
	try {
		const response = await axios.post<AuthResponse>(
			`${API_BASE_URL}/auth/login`,
			credentials,
		);
		return response.data;
	} catch (error) {
		if (axios.isAxiosError(error) && error.response) {
			throw new Error(error.response.data.message || "Login failed");
		}
		throw error;
	}
};

/**
 * Logout user
 */
export const logout = async (): Promise<void> => {
	try {
		await axios.post(`${API_BASE_URL}/auth/logout`);
	} catch (error) {
		console.error("Logout error:", error);
	}
};

/**
 * Get current user
 */
export const getCurrentUser = async (): Promise<User> => {
	try {
		const response = await axios.get<{ success: boolean; data: User }>(
			`${API_BASE_URL}/auth/me`,
		);
		return response.data.data;
	} catch (error) {
		throw error;
	}
};

// Add authentication token to all requests (only when token exists to avoid "Bearer null")
axios.interceptors.request.use(
	(config) => {
		const token = localStorage.getItem("token");
		if (token && token !== "null" && token !== "undefined") {
			config.headers.Authorization = `Bearer ${token}`;
		}
		return config;
	},
	(error) => {
		return Promise.reject(error);
	},
);
