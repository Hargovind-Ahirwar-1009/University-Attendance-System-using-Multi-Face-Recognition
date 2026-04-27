import * as faceapi from "face-api.js";
import { BlinkState } from "../types";

/**
 * Calculate Eye Aspect Ratio (EAR) for blink detection
 * Based on the paper "Real-Time Eye Blink Detection using Facial Landmarks"
 */
const calculateEAR = (eyeLandmarks: faceapi.Point[]): number => {
	// Vertical eye landmarks
	const v1 = euclideanDistance(eyeLandmarks[1], eyeLandmarks[5]);
	const v2 = euclideanDistance(eyeLandmarks[2], eyeLandmarks[4]);

	// Horizontal eye landmark
	const h = euclideanDistance(eyeLandmarks[0], eyeLandmarks[3]);

	// Eye Aspect Ratio
	return (v1 + v2) / (2.0 * h);
};

/**
 * Calculate Euclidean distance between two points
 */
const euclideanDistance = (p1: faceapi.Point, p2: faceapi.Point): number => {
	return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
};

/**
 * Extract eye landmarks from face landmarks
 */
const getEyeLandmarks = (landmarks: faceapi.FaceLandmarks68) => {
	const positions = landmarks.positions;

	// Left eye landmarks (36-41)
	const leftEye = positions.slice(36, 42);

	// Right eye landmarks (42-47)
	const rightEye = positions.slice(42, 48);

	return { leftEye, rightEye };
};

/** Absolute EAR below this = eyes closed (fallback when no baseline yet) */
const ABSOLUTE_EAR_THRESHOLD = 0.2;
/** EAR below (baseline * this) = blink (relative) */
const RELATIVE_BLINK_RATIO = 0.6;
/** Cooldown between counted blinks (ms) */
const BLINK_COOLDOWN_MS = 100;

/**
 * Detect blink from face landmarks.
 * Uses baseline-relative detection: tracks open-eye EAR and counts a blink when EAR drops below ~60% of that.
 * Works across different face scales and face-api.js landmark scales.
 */
export const detectBlink = (
	landmarks: faceapi.FaceLandmarks68,
	previousState: BlinkState,
	_earThreshold?: number,
): BlinkState => {
	const { leftEye, rightEye } = getEyeLandmarks(landmarks);

	const leftEAR = calculateEAR(leftEye);
	const rightEAR = calculateEAR(rightEye);

	const minEAR = Math.min(leftEAR, rightEAR);

	const currentTime = Date.now();
	const timeSinceLastBlink = currentTime - previousState.lastBlinkTime;

	// Baseline: when eyes look open, raise running max EAR so we adapt to this face
	let openEyeEAR = previousState.openEyeEAR ?? minEAR;
	const relativeThreshold = openEyeEAR * RELATIVE_BLINK_RATIO;
	if (minEAR >= relativeThreshold && minEAR >= ABSOLUTE_EAR_THRESHOLD) {
		openEyeEAR = Math.max(openEyeEAR, minEAR * 0.97);
	}

	// Blink = EAR drops below baseline ratio or below absolute threshold
	const isCurrentlyBlinking = minEAR < relativeThreshold || minEAR < ABSOLUTE_EAR_THRESHOLD;

	let newBlinkCount = previousState.blinkCount;
	let lastBlinkTime = previousState.lastBlinkTime;

	if (
		isCurrentlyBlinking &&
		!previousState.isBlinking &&
		timeSinceLastBlink > BLINK_COOLDOWN_MS
	) {
		newBlinkCount++;
		lastBlinkTime = currentTime;
	}

	return {
		leftEye: leftEAR,
		rightEye: rightEAR,
		isBlinking: isCurrentlyBlinking,
		blinkCount: newBlinkCount,
		lastBlinkTime,
		openEyeEAR,
	};
};

/**
 * Initialize blink state
 */
export const initializeBlinkState = (): BlinkState => ({
	leftEye: 0,
	rightEye: 0,
	isBlinking: false,
	blinkCount: 0,
	lastBlinkTime: 0,
});

/**
 * Reset blink counter
 */
export const resetBlinkCount = (state: BlinkState): BlinkState => ({
	...state,
	blinkCount: 0,
});

/**
 * Check if liveness test passed (minimum blinks detected)
 */
export const hasPassedLivenessTest = (
	blinkState: BlinkState,
	requiredBlinks: number = 1,
): boolean => {
	return blinkState.blinkCount >= requiredBlinks;
};
