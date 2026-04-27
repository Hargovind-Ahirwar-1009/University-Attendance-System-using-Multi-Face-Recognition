import * as faceapi from "face-api.js";
import { ModelLoadingProgress } from "../types";

/**
 * Load all required face-api.js models
 * @param onProgress - Callback for tracking loading progress
 */
export const loadFaceApiModels = async (
	onProgress?: (progress: ModelLoadingProgress) => void,
): Promise<void> => {
	const MODEL_URL = "/models";

	const models = [
		{
			name: "TinyFaceDetector",
			loader: () => faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
		},
		{
			name: "SsdMobilenetv1",
			loader: () => faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
		},
		{
			name: "FaceLandmark68Net",
			loader: () => faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
		},
		{
			name: "FaceRecognitionNet",
			loader: () =>
				faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
		},
		{
			name: "FaceExpressionNet",
			loader: () => faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL),
		},
	];

	for (const model of models) {
		try {
			onProgress?.({ model: model.name, loaded: false });
			await model.loader();
			onProgress?.({ model: model.name, loaded: true });
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : "Unknown error";
			onProgress?.({
				model: model.name,
				loaded: false,
				error: errorMessage,
			});
			throw new Error(`Failed to load ${model.name}: ${errorMessage}`);
		}
	}
};

/**
 * Detect faces in a video element with landmarks and descriptors
 */
export const detectFaces = async (
	videoElement: HTMLVideoElement,
): Promise<
	faceapi.WithFaceLandmarks<
		{ detection: faceapi.FaceDetection; descriptor: Float32Array },
		faceapi.FaceLandmarks68
	>[]
> => {
	const detections = await faceapi
		.detectAllFaces(videoElement, new faceapi.TinyFaceDetectorOptions())
		.withFaceLandmarks()
		.withFaceDescriptors();

	return detections;
};

/** Intersection-over-union for two face boxes (face-api Box) */
function boxIoU(a: faceapi.Box, b: faceapi.Box): number {
	const x1 = Math.max(a.x, b.x);
	const y1 = Math.max(a.y, b.y);
	const x2 = Math.min(a.x + a.width, b.x + b.width);
	const y2 = Math.min(a.y + a.height, b.y + b.height);
	const interW = Math.max(0, x2 - x1);
	const interH = Math.max(0, y2 - y1);
	const inter = interW * interH;
	const areaA = a.width * a.height;
	const areaB = b.width * b.height;
	const union = areaA + areaB - inter;
	return union <= 0 ? 0 : inter / union;
}

export type FaceLandmarksWithDescriptor = faceapi.WithFaceLandmarks<
	{ detection: faceapi.FaceDetection; descriptor: Float32Array },
	faceapi.FaceLandmarks68
>;

/**
 * Merge two detection runs (e.g. SSD + Tiny) and drop overlapping boxes (NMS).
 * Keeps the higher-scoring detection when IoU &gt; threshold.
 */
function mergeFaceDetectionsNMS(
	list: FaceLandmarksWithDescriptor[],
	iouThreshold: number,
): FaceLandmarksWithDescriptor[] {
	if (list.length <= 1) return list;
	const sorted = [...list].sort(
		(a, b) => b.detection.score - a.detection.score,
	);
	const kept: FaceLandmarksWithDescriptor[] = [];
	while (sorted.length > 0) {
		const best = sorted.shift()!;
		kept.push(best);
		for (let i = sorted.length - 1; i >= 0; i--) {
			if (boxIoU(best.detection.box, sorted[i].detection.box) >= iouThreshold) {
				sorted.splice(i, 1);
			}
		}
	}
	return kept;
}

/**
 * Draw image to canvas with mild contrast/brightness boost to help detection in hard lighting.
 */
export function createEnhancedImageCanvas(
	source: HTMLImageElement | HTMLCanvasElement,
	maxSide: number = 1920,
): HTMLCanvasElement {
	const w =
		source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
	const h =
		source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
	if (!w || !h) {
		const c = document.createElement("canvas");
		c.width = 1;
		c.height = 1;
		return c;
	}
	let tw = w;
	let th = h;
	const scale = Math.min(1, maxSide / Math.max(w, h));
	if (scale < 1) {
		tw = Math.round(w * scale);
		th = Math.round(h * scale);
	}
	const canvas = document.createElement("canvas");
	canvas.width = tw;
	canvas.height = th;
	const ctx = canvas.getContext("2d");
	if (!ctx) return canvas;
	ctx.filter = "contrast(1.12) saturate(1.08) brightness(1.03)";
	ctx.drawImage(source, 0, 0, tw, th);
	ctx.filter = "none";
	return canvas;
}

/**
 * Strong multi-face detection for **still images** (uploads, group photos):
 * combines SSD MobileNet (better recall on multiple scales) with TinyFace at 608px,
 * merges duplicates, and repeats on a contrast-enhanced copy for difficult lighting.
 * Use this instead of Tiny-only when analyzing photos with several people.
 */
export const detectAllFacesLandmarksDescriptorsRobust = async (
	input: HTMLImageElement | HTMLCanvasElement,
): Promise<FaceLandmarksWithDescriptor[]> => {
	const ssdOpts = new faceapi.SsdMobilenetv1Options({
		minConfidence: 0.22,
		maxResults: 80,
	});
	const tinyOpts = new faceapi.TinyFaceDetectorOptions({
		inputSize: 608,
		scoreThreshold: 0.12,
	});

	const detectOn = async (el: HTMLImageElement | HTMLCanvasElement) => {
		const ssd = await faceapi.detectAllFaces(el, ssdOpts).withFaceLandmarks().withFaceDescriptors();
		const tiny = await faceapi.detectAllFaces(el, tinyOpts).withFaceLandmarks().withFaceDescriptors();
		return mergeFaceDetectionsNMS([...ssd, ...tiny], 0.38);
	};

	const fromInput = await detectOn(input);
	let fromEnhanced: FaceLandmarksWithDescriptor[] = [];
	try {
		const c = createEnhancedImageCanvas(input);
		if (c.width > 1 && c.height > 1) {
			fromEnhanced = await detectOn(c);
		}
	} catch {
		// ignore preprocessing failures
	}
	return mergeFaceDetectionsNMS([...fromInput, ...fromEnhanced], 0.38);
};

/**
 * Get face descriptor for matching
 */
export const getFaceDescriptor = async (
	videoElement: HTMLVideoElement,
): Promise<Float32Array | null> => {
	const detection = await faceapi
		.detectSingleFace(videoElement, new faceapi.TinyFaceDetectorOptions())
		.withFaceLandmarks()
		.withFaceDescriptor();

	return detection?.descriptor || null;
};

/**
 * Match a face descriptor against an array of known descriptors
 * @param descriptor - The descriptor to match
 * @param knownDescriptors - Array of known face descriptors
 * @param threshold - Distance threshold for matching (default: 0.5)
 * @returns Index of matched descriptor or -1 if no match
 */
export const matchFaceDescriptor = (
	descriptor: Float32Array,
	knownDescriptors: Float32Array[],
	threshold: number = 0.5,
): { index: number; distance: number } => {
	if (knownDescriptors.length === 0) {
		return { index: -1, distance: 1 };
	}
	// FaceMatcher expects LabeledFaceDescriptors (label + descriptors array per person)
	const labeled = knownDescriptors.map((desc, i) =>
		new faceapi.LabeledFaceDescriptors(String(i), [desc]),
	);
	const faceMatcher = new faceapi.FaceMatcher(labeled, threshold);
	const bestMatch = faceMatcher.findBestMatch(descriptor);

	if (bestMatch.label === "unknown") {
		return { index: -1, distance: bestMatch.distance };
	}

	const index = parseInt(bestMatch.label, 10);
	if (Number.isNaN(index) || index < 0 || index >= knownDescriptors.length) {
		return { index: -1, distance: 1 };
	}
	return {
		index,
		distance: bestMatch.distance,
	};
};

/**
 * Initialize webcam access
 */
export const initializeWebcam = async (
	videoElement: HTMLVideoElement,
	width: number = 640,
	height: number = 480,
): Promise<MediaStream> => {
	try {
		const stream = await navigator.mediaDevices.getUserMedia({
			video: {
				width: { ideal: width },
				height: { ideal: height },
				facingMode: "user",
			},
		});

		videoElement.srcObject = stream;

		return new Promise((resolve, reject) => {
			videoElement.onloadedmetadata = () => {
				videoElement
					.play()
					.then(() => resolve(stream))
					.catch(reject);
			};
		});
	} catch (error) {
		throw new Error(
			`Failed to access webcam: ${error instanceof Error ? error.message : "Unknown error"}`,
		);
	}
};

/**
 * Stop webcam stream
 */
export const stopWebcam = (stream: MediaStream | null): void => {
	if (stream) {
		stream.getTracks().forEach((track) => track.stop());
	}
};

/**
 * Draw face detection results on canvas
 */
export const drawDetections = (
	canvas: HTMLCanvasElement,
	detections: faceapi.WithFaceLandmarks<
		{ detection: faceapi.FaceDetection; descriptor: Float32Array },
		faceapi.FaceLandmarks68
	>[],
	displaySize: { width: number; height: number },
): void => {
	const resizedDetections = faceapi.resizeResults(detections, displaySize);

	const ctx = canvas.getContext("2d");
	if (ctx) {
		ctx.clearRect(0, 0, canvas.width, canvas.height);
	}

	faceapi.draw.drawDetections(canvas, resizedDetections);
	faceapi.draw.drawFaceLandmarks(canvas, resizedDetections);
};

/** Minimum match confidence (0–100) required to accept a face as a known student */
export const MIN_MATCH_CONFIDENCE_PERCENT = 60;

export type EnrolledForMatching = {
	_id?: string;
	name: string;
	faceDescriptor?: number[];
};

export type MatchRowResult = {
	student: EnrolledForMatching | null;
	confidence: number;
};

/**
 * One label per face: "Name (conf%)" or "Unknown"
 */
export const getMatchLabelsForDescriptors = (
	descriptorList: Float32Array[],
	enrolledStudents: EnrolledForMatching[],
	threshold: number,
	minConfidencePercent: number = MIN_MATCH_CONFIDENCE_PERCENT,
): string[] => {
	const enrolled = enrolledStudents.filter((s) => s.faceDescriptor && s.faceDescriptor.length === 128);
	if (enrolled.length === 0) {
		return descriptorList.map(() => "No enrolled faces");
	}
	const known = enrolled.map((s) => new Float32Array(s.faceDescriptor!));
	return descriptorList.map((d) => {
		const { index, distance } = matchFaceDescriptor(d, known, threshold);
		if (index === -1) return "Unknown";
		const conf = calculateConfidence(distance);
		if (conf < minConfidencePercent) return "Unknown";
		return `${enrolled[index].name} (${conf}%)`;
	});
};

/**
 * Drops matches below min confidence, then keeps at most one box per enrolled student
 * (highest confidence). Unknown / low-confidence faces are all kept.
 */
export function filterDetectionsByMinConfidenceAndUniqueStudents(
	detections: FaceLandmarksWithDescriptor[],
	enrolledStudents: EnrolledForMatching[],
	distanceThreshold: number,
	options?: {
		minConfidencePercent?: number;
		dedupeSameStudent?: boolean;
	},
): {
	detections: FaceLandmarksWithDescriptor[];
	labels: string[];
	rows: MatchRowResult[];
} {
	const minConf = options?.minConfidencePercent ?? MIN_MATCH_CONFIDENCE_PERCENT;
	const dedupe = options?.dedupeSameStudent ?? true;

	const enrolled = enrolledStudents.filter((s) => s.faceDescriptor && s.faceDescriptor.length === 128);
	if (enrolled.length === 0) {
		return {
			detections,
			labels: detections.map(() => "No enrolled faces"),
			rows: detections.map(() => ({ student: null, confidence: 0 })),
		};
	}
	const known = enrolled.map((s) => new Float32Array(s.faceDescriptor!));

	type Row = {
		r: number;
		det: FaceLandmarksWithDescriptor;
		student: EnrolledForMatching | null;
		confidence: number;
		label: string;
	};

	const built: Row[] = detections.map((det, r) => {
		const { index, distance } = matchFaceDescriptor(det.descriptor, known, distanceThreshold);
		const conf = calculateConfidence(distance);
		if (index === -1 || conf < minConf) {
			return {
				r,
				det,
				student: null,
				confidence: conf,
				label: "Unknown",
			};
		}
		const student = enrolled[index];
		return {
			r,
			det,
			student,
			confidence: conf,
			label: `${student.name} (${conf}%)`,
		};
	});

	if (!dedupe) {
		return {
			detections,
			labels: built.map((b) => b.label),
			rows: built.map((b) => ({ student: b.student, confidence: b.confidence })),
		};
	}

	const keep = new Set<number>();
	const bestIdxByStudent = new Map<string, number>();

	for (let i = 0; i < built.length; i++) {
		const b = built[i];
		if (!b.student) {
			keep.add(i);
			continue;
		}
		const key = b.student._id ?? b.student.name;
		const prev = bestIdxByStudent.get(key);
		if (prev === undefined || b.confidence > built[prev].confidence) {
			bestIdxByStudent.set(key, i);
		}
	}
	for (const idx of bestIdxByStudent.values()) keep.add(idx);

	const order = [...keep].sort((a, b) => a - b);
	const filtered = order.map((i) => built[i]);

	return {
		detections: filtered.map((b) => b.det),
		labels: filtered.map((b) => b.label),
		rows: filtered.map((b) => ({ student: b.student, confidence: b.confidence })),
	};
}

/**
 * Draw face boxes and name labels (no landmarks — cleaner for identification UI)
 */
export const drawDetectionsWithNameLabels = (
	canvas: HTMLCanvasElement,
	detections: faceapi.WithFaceLandmarks<
		{ detection: faceapi.FaceDetection; descriptor: Float32Array },
		faceapi.FaceLandmarks68
	>[],
	displaySize: { width: number; height: number },
	labels: string[],
): void => {
	const resizedDetections = faceapi.resizeResults(detections, displaySize);
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	ctx.clearRect(0, 0, canvas.width, canvas.height);

	resizedDetections.forEach((det, i) => {
		const box = det.detection.box;
		const label = labels[i] ?? "—";
		const unknown = label === "Unknown" || label === "No enrolled faces";
		ctx.strokeStyle = unknown ? "#f87171" : "#4ade80";
		ctx.lineWidth = 3;
		ctx.strokeRect(box.x, box.y, box.width, box.height);

		ctx.font = "600 15px system-ui, Segoe UI, sans-serif";
		const padding = 8;
		const maxW = canvas.width - box.x - 4;
		let text = label.length > 48 ? `${label.slice(0, 45)}…` : label;
		let tw = ctx.measureText(text).width + padding * 2;
		if (tw > maxW && maxW > 40) {
			text = `${text.slice(0, 30)}…`;
			tw = Math.min(ctx.measureText(text).width + padding * 2, maxW);
		}
		const labelH = 24;
		let labelY = box.y - labelH - 4;
		if (labelY < 2) labelY = box.y + box.height + 4;

		ctx.fillStyle = unknown ? "rgba(127, 29, 29, 0.92)" : "rgba(21, 128, 61, 0.92)";
		ctx.fillRect(box.x, labelY, tw, labelH);
		ctx.fillStyle = "#ffffff";
		ctx.fillText(text, box.x + padding, labelY + 17);
	});
};

/**
 * Calculate confidence score from distance (0-100%)
 */
export const calculateConfidence = (distance: number): number => {
	// Convert distance (0-1) to confidence percentage
	// Lower distance = higher confidence
	const confidence = Math.max(0, Math.min(100, (1 - distance) * 100));
	return Math.round(confidence * 10) / 10; // Round to 1 decimal
};
