import * as faceapi from "face-api.js";

/**
 * Student interface representing a registered student in the system
 */
export interface Student {
	_id: string;
	rollNumber: string;
	name: string;
	email: string;
	department?: string;
	faceDescriptor?: number[];
	photo?: string;
	createdAt?: Date;
	updatedAt?: Date;
}

/**
 * Attendance record interface
 */
export interface AttendanceRecord {
	_id?: string;
	studentId?: string;
	student?: { rollNumber?: string; name: string; email?: string };
	name: string;
	timestamp: Date;
	confidence: number;
	sessionId?: string;
}

/**
 * Face detection result with additional metadata
 */
export interface FaceDetectionResult {
	detection: faceapi.FaceDetection;
	descriptor: Float32Array;
	expressions?: faceapi.FaceExpressions;
	landmarks?: faceapi.FaceLandmarks68;
}

/**
 * Blink detection state
 */
export interface BlinkState {
	leftEye: number;
	rightEye: number;
	isBlinking: boolean;
	blinkCount: number;
	lastBlinkTime: number;
	/** Running max EAR when eyes open (baseline for relative blink detection) */
	openEyeEAR?: number;
}

/**
 * Face match result
 */
export interface FaceMatchResult {
	student: Student;
	distance: number;
	confidence: number;
}

/**
 * Scanner status types
 */
export type ScannerStatus =
	| "initializing"
	| "loading-models"
	| "ready"
	| "scanning"
	| "processing"
	| "success"
	| "error";

/**
 * Scanner state interface
 */
export interface ScannerState {
	status: ScannerStatus;
	message: string;
	error?: string;
	currentStudent?: Student;
	confidence?: number;
}

/**
 * Model loading progress
 */
export interface ModelLoadingProgress {
	model: string;
	loaded: boolean;
	error?: string;
}

/**
 * API Response wrapper
 */
export interface ApiResponse<T> {
	success: boolean;
	data?: T;
	message?: string;
	error?: string;
}

/**
 * Face recognition settings
 */
export interface FaceRecognitionSettings {
	matchThreshold: number; // Distance threshold for face matching (0.4-0.6 typical)
	minConfidence: number; // Minimum detection confidence (0.5-0.7)
	blinkRequired: boolean; // Require blink detection for liveness
	blinkThreshold: number; // Number of blinks required (usually 1-2)
	videoWidth: number;
	videoHeight: number;
}

/**
 * Default settings for face recognition
 */
export const DEFAULT_SETTINGS: FaceRecognitionSettings = {
	matchThreshold: 0.5,
	minConfidence: 0.5,
	blinkRequired: false,
	blinkThreshold: 1,
	videoWidth: 640,
	videoHeight: 480,
};
