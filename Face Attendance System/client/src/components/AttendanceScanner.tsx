import React, { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import * as faceapi from "face-api.js";
import axios from "axios";
import {
	Student,
	ScannerStatus,
	ModelLoadingProgress,
	DEFAULT_SETTINGS,
	BlinkState,
} from "../types";
import {
	loadFaceApiModels,
	initializeWebcam,
	stopWebcam,
	detectFaces,
	matchFaceDescriptor,
	drawDetectionsWithNameLabels,
	calculateConfidence,
	detectAllFacesLandmarksDescriptorsRobust,
	filterDetectionsByMinConfidenceAndUniqueStudents,
	MIN_MATCH_CONFIDENCE_PERCENT,
} from "../utils/faceDetection";
import {
	detectBlink,
	initializeBlinkState,
	hasPassedLivenessTest,
} from "../utils/blinkDetection";
import { fetchStudents, markAttendance } from "../utils/api";
import {
	FaVideo,
	FaCheckCircle,
	FaExclamationTriangle,
	FaArrowLeft,
	FaCamera,
	FaUpload,
	FaImage,
} from "react-icons/fa";
import Swal from "sweetalert2";
import { useCaptureCooldown } from "../hooks/useCaptureCooldown";

/**
 * AttendanceScanner Component
 * Enterprise-grade face recognition attendance system with blink detection
 */
const AttendanceScanner: React.FC = () => {
	const { sessionId } = useParams<{ sessionId?: string }>();
	const navigate = useNavigate();
	
	// Video and canvas refs
	const videoRef = useRef<HTMLVideoElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const uploadImgRef = useRef<HTMLImageElement>(null);
	const uploadCanvasRef = useRef<HTMLCanvasElement>(null);
	const uploadFileInputRef = useRef<HTMLInputElement>(null);
	const uploadObjectUrlRef = useRef<string | null>(null);
	const streamRef = useRef<MediaStream | null>(null);
	const animationFrameRef = useRef<number | null>(null);
	const attendanceMarkedRef = useRef(false);
	const markingInProgressRef = useRef(false);
	const stopLoopRef = useRef(false);

	// State management
	const [status, setStatus] = useState<ScannerStatus>("initializing");
	const [message, setMessage] = useState<string>("Initializing system...");
	const [error, setError] = useState<string | null>(null);
	const [students, setStudents] = useState<Student[]>([]);
	const [modelProgress, setModelProgress] = useState<ModelLoadingProgress[]>(
		[],
	);
	const [blinkState, setBlinkState] = useState<BlinkState>(
		initializeBlinkState(),
	);
	const [matchedStudent, setMatchedStudent] = useState<Student | null>(null);
	const [confidence, setConfidence] = useState<number>(0);
	const [isScanning, setIsScanning] = useState(false);
	const [capturing, setCapturing] = useState(false);
	/** camera = live session; upload = mark from a still photo */
	const [inputSource, setInputSource] = useState<"camera" | "upload">("camera");
	const [uploadPreviewUrl, setUploadPreviewUrl] = useState<string | null>(null);
	const [sessionInfo, setSessionInfo] = useState<any>(null);
	const [sessionAttendance, setSessionAttendance] = useState<{
		list: Array<{ name?: string; student?: { name?: string }; studentId?: string }>;
		enrolledCount: number;
		presentCount: number;
	} | null>(null);

	const {
		isCooling: captureCooling,
		remainingSec: captureRemainingSec,
		startCooldown: startCaptureCooldown,
	} = useCaptureCooldown(3500);
	const {
		isCooling: uploadCooling,
		remainingSec: uploadRemainingSec,
		startCooldown: startUploadCooldown,
	} = useCaptureCooldown(3500);
	const captureCoolingRef = useRef(false);
	const uploadCoolingRef = useRef(false);
	captureCoolingRef.current = captureCooling;
	uploadCoolingRef.current = uploadCooling;

	/**
	 * Load session info if sessionId is provided
	 */
	useEffect(() => {
		if (sessionId) {
			const fetchSession = async () => {
				try {
					const response = await axios.get(`/api/sessions/${sessionId}`, {
						headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
					});
					setSessionInfo(response.data.data);
				} catch (error) {
					console.error("Failed to fetch session info:", error);
				}
			};
			fetchSession();
		}
	}, [sessionId]);

	/** Fetch present list for this session (X out of Y, names) */
	const fetchSessionAttendance = useCallback(async () => {
		if (!sessionId) return;
		try {
			const res = await axios.get(`/api/sessions/${sessionId}/attendance`, {
				headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
			});
			setSessionAttendance(res.data.data || null);
		} catch {
			setSessionAttendance(null);
		}
	}, [sessionId]);

	useEffect(() => {
		if (!sessionId) return;
		fetchSessionAttendance();
		const t = setInterval(fetchSessionAttendance, 10000);
		return () => clearInterval(t);
	}, [sessionId, fetchSessionAttendance]);

	/**
	 * Initialize models and load students
	 */
	useEffect(() => {
		const initialize = async () => {
			try {
				setStatus("loading-models");
				setMessage("Loading AI models...");

				// Load face-api models
				await loadFaceApiModels((progress) => {
					setModelProgress((prev) => {
						const existing = prev.find(
							(p) => p.model === progress.model,
						);
						if (existing) {
							return prev.map((p) =>
								p.model === progress.model ? progress : p,
							);
						}
						return [...prev, progress];
					});
				});

				setMessage("Loading student database...");

				// Fetch students from backend
				const studentData = await fetchStudents();
				setStudents(studentData);

				if (studentData.length === 0) {
					setError("No students registered in the system");
					setStatus("error");
					return;
				}

				setStatus("ready");
				setMessage('System ready. Click "Start Scanning" to begin.');
			} catch (err) {
				const errorMessage =
					err instanceof Error ? err.message : "Unknown error";
				setError(errorMessage);
				setStatus("error");
				setMessage("Failed to initialize system");
			}
		};

		initialize();

		return () => {
			// Cleanup on unmount
			if (animationFrameRef.current) {
				cancelAnimationFrame(animationFrameRef.current);
			}
			stopWebcam(streamRef.current);
		};
	}, []);

	/**
	 * Start scanning process
	 */
	const startScanning = useCallback(async () => {
		if (!videoRef.current) return;

		try {
			setInputSource("camera");
			attendanceMarkedRef.current = false;
			markingInProgressRef.current = false;
			stopLoopRef.current = false;
			setIsScanning(true);
			setStatus("scanning");
			setMessage("Starting webcam...");
			setBlinkState(initializeBlinkState());
			setMatchedStudent(null);
			setConfidence(0);

			// Initialize webcam
			const stream = await initializeWebcam(
				videoRef.current,
				DEFAULT_SETTINGS.videoWidth,
				DEFAULT_SETTINGS.videoHeight,
			);
			streamRef.current = stream;

			setMessage("Look at the camera — your face will be recognized and attendance marked.");

			// Start detection loop
			detectLoop();
		} catch (err) {
			const errorMessage =
				err instanceof Error ? err.message : "Unknown error";
			setError(errorMessage);
			setStatus("error");
			setMessage("Failed to start webcam");
			setIsScanning(false);
		}
	}, []);

	/**
	 * Stop scanning process
	 */
	const stopScanning = useCallback(() => {
		if (animationFrameRef.current) {
			cancelAnimationFrame(animationFrameRef.current);
			animationFrameRef.current = null;
		}

		stopWebcam(streamRef.current);
		streamRef.current = null;

		setIsScanning(false);
		setStatus("ready");
		setMessage('Scanning stopped. Click "Start Scanning" to begin again.');
		setBlinkState(initializeBlinkState());
		attendanceMarkedRef.current = false;
		markingInProgressRef.current = false;
		stopLoopRef.current = false;

		// Clear canvas
		if (canvasRef.current) {
			const ctx = canvasRef.current.getContext("2d");
			ctx?.clearRect(
				0,
				0,
				canvasRef.current.width,
				canvasRef.current.height,
			);
		}
	}, []);

	/**
	 * Main detection loop
	 */
	const detectLoop = useCallback(async () => {
		if (!videoRef.current || !canvasRef.current || !isScanning) return;
		if (attendanceMarkedRef.current || stopLoopRef.current) return;

		try {
			const detections = await detectFaces(videoRef.current);

			// Draw detections on canvas
			const displaySize = {
				width: videoRef.current.videoWidth,
				height: videoRef.current.videoHeight,
			};

			const enrolled = students.filter(
				(s) => s.faceDescriptor && s.faceDescriptor.length === 128,
			);
			const { detections: fd, labels } = filterDetectionsByMinConfidenceAndUniqueStudents(
				detections,
				enrolled,
				DEFAULT_SETTINGS.matchThreshold,
				{ minConfidencePercent: MIN_MATCH_CONFIDENCE_PERCENT, dedupeSameStudent: true },
			);

			if (canvasRef.current) {
				canvasRef.current.width = displaySize.width;
				canvasRef.current.height = displaySize.height;
				drawDetectionsWithNameLabels(canvasRef.current, fd, displaySize, labels);
			}

			if (fd.length === 0) {
				setMessage(
					"No face detected. Please position yourself in front of the camera.",
				);
			} else if (fd.length > 1) {
				setMessage(
					"Multiple faces detected. Please ensure only one person is visible.",
				);
			} else {
				if (attendanceMarkedRef.current || stopLoopRef.current) {
					animationFrameRef.current = requestAnimationFrame(detectLoop);
					return;
				}
				const detection = fd[0];

				// Update blink state (0.22 = more sensitive so blinks register reliably)
				const newBlinkState = detectBlink(
					detection.landmarks,
					blinkState,
					0.22,
				);
				setBlinkState(newBlinkState);

				// Check confidence
				if (
					detection.detection.score < DEFAULT_SETTINGS.minConfidence
				) {
					setMessage(
						`Face detected but confidence too low (${(detection.detection.score * 100).toFixed(1)}%). Please adjust lighting.`,
					);
				} else if (
					DEFAULT_SETTINGS.blinkRequired &&
					!hasPassedLivenessTest(
						newBlinkState,
						DEFAULT_SETTINGS.blinkThreshold,
					)
				) {
					setMessage(
						`Please blink ${DEFAULT_SETTINGS.blinkThreshold} time(s) for liveness verification (${newBlinkState.blinkCount}/${DEFAULT_SETTINGS.blinkThreshold})`,
					);
				} else {
					// Attempt to match face (only if we haven't already marked / stopped)
					if (!stopLoopRef.current && !attendanceMarkedRef.current) {
						await attemptFaceMatch(detection.descriptor);
					}
				}
			}
		} catch (err) {
			console.error("Detection error:", err);
		}

		if (stopLoopRef.current || attendanceMarkedRef.current) return;
		// Continue loop
		animationFrameRef.current = requestAnimationFrame(detectLoop);
	}, [blinkState, isScanning, students]);

	/**
	 * Attempt to match detected face with registered students (only those with enrolled face).
	 * Marks attendance at most once per session; treats 409 (already marked) as success.
	 */
	const attemptFaceMatch = async (descriptor: Float32Array) => {
		if (attendanceMarkedRef.current) return;
		if (markingInProgressRef.current) return;
		markingInProgressRef.current = true;

		const enrolled = students.filter(
			(s) => s.faceDescriptor && s.faceDescriptor.length === 128,
		);
		if (enrolled.length === 0) {
			markingInProgressRef.current = false;
			return;
		}

		try {
			setStatus("processing");
			setMessage("Processing face data...");

			const knownDescriptors = enrolled.map(
				(s) => new Float32Array(s.faceDescriptor!),
			);

			const { index, distance } = matchFaceDescriptor(
				descriptor,
				knownDescriptors,
				DEFAULT_SETTINGS.matchThreshold,
			);
			const conf = calculateConfidence(distance);

			if (index === -1 || conf < MIN_MATCH_CONFIDENCE_PERCENT) {
				setMessage(
					index === -1
						? "Face not recognized. Please register first."
						: `Match confidence below ${MIN_MATCH_CONFIDENCE_PERCENT}% (${conf.toFixed(1)}%). Move closer or improve lighting.`,
				);
				setStatus("scanning");
				await Swal.fire({
					icon: "warning",
					title: "Not recognized",
					text:
						index === -1
							? "Face not recognized. Please register first in Face Enrollment."
							: `Match must be at least ${MIN_MATCH_CONFIDENCE_PERCENT}% confidence (got ${conf.toFixed(1)}%).`,
				});
			} else {
				const student = enrolled[index];

				setMatchedStudent(student);
				setConfidence(conf);
				setStatus("success");
				setMessage(`Welcome, ${student.name}!`);

				// Stop loop only while we send the request (avoid duplicate for same frame)
				stopLoopRef.current = true;
				attendanceMarkedRef.current = true;
				try {
					const result = await markAttendance(
						student._id,
						conf,
						sessionId,
						sessionInfo?.subject?._id,
					);
					if (result.alreadyMarked) {
						setMessage(`Attendance already recorded. Welcome, ${student.name}!`);
						await Swal.fire({
							icon: "info",
							title: student.name,
							text: "Attendance already recorded for this session.",
						});
					} else {
						setMessage(`Welcome, ${student.name}! Attendance marked.`);
						await Swal.fire({
							icon: "success",
							title: student.name,
							text: "Attendance marked successfully.",
						});
					}
					// Allow capturing the next person after Swal is closed
					attendanceMarkedRef.current = false;
					stopLoopRef.current = false;
					setMessage("You can capture the next person. Click Capture to mark attendance.");
					setStatus("scanning");
					fetchSessionAttendance();
				} catch (err: any) {
					stopLoopRef.current = false;
					attendanceMarkedRef.current = false;
					console.error("Failed to mark attendance:", err);
					setError("Recognition successful but failed to record attendance");
					await Swal.fire({
						icon: "error",
						title: "Error",
						text: err?.message || "Failed to record attendance.",
					});
				}
			}
		} catch (err) {
			console.error("Match error:", err);
			setStatus("scanning");
		} finally {
			markingInProgressRef.current = false;
		}
	};

	/**
	 * Mark attendance for every recognized face in one image (upload or multi-face capture).
	 * Each face is matched to an enrolled student; duplicates by student are skipped.
	 */
	const attemptFaceMatchBatch = useCallback(
		async (
			detections: Array<{
				descriptor: Float32Array;
				detection: { score: number };
			}>,
		) => {
			if (markingInProgressRef.current) return;
			const enrolled = students.filter(
				(s) => s.faceDescriptor && s.faceDescriptor.length === 128,
			);
			if (enrolled.length === 0 || detections.length === 0) return;

			const knownDescriptors = enrolled.map((s) => new Float32Array(s.faceDescriptor!));
			const matches: { student: Student; confidence: number }[] = [];
			const seen = new Set<string>();

			for (const det of detections) {
				if (det.detection.score < DEFAULT_SETTINGS.minConfidence) continue;
				const { index, distance } = matchFaceDescriptor(
					det.descriptor,
					knownDescriptors,
					DEFAULT_SETTINGS.matchThreshold,
				);
				const conf = calculateConfidence(distance);
				if (index === -1 || conf < MIN_MATCH_CONFIDENCE_PERCENT) continue;
				const student = enrolled[index];
				if (seen.has(student._id)) continue;
				seen.add(student._id);
				matches.push({ student, confidence: conf });
			}

			if (matches.length === 0) {
				setMessage(`No faces matched enrolled students at ≥${MIN_MATCH_CONFIDENCE_PERCENT}% confidence.`);
				setStatus("scanning");
				await Swal.fire({
					icon: "warning",
					title: "No matches",
					text: `Could not match any face at ≥${MIN_MATCH_CONFIDENCE_PERCENT}% confidence.`,
				});
				return;
			}

			markingInProgressRef.current = true;
			setStatus("processing");
			setMessage(
				matches.length > 1
					? `Marking attendance for ${matches.length} students...`
					: `Marking attendance for ${matches[0].student.name}...`,
			);
			setError(null);

			try {
				const lines: string[] = [];
				let lastStudent: Student | null = null;
				let lastConf = 0;
				for (const { student, confidence: conf } of matches) {
					try {
						const result = await markAttendance(
							student._id,
							conf,
							sessionId,
							sessionInfo?.subject?._id,
						);
						lastStudent = student;
						lastConf = conf;
						lines.push(
							result.alreadyMarked
								? `<strong>${student.name}</strong>: already recorded for this session`
								: `<strong>${student.name}</strong>: attendance marked (${conf.toFixed(1)}%)`,
						);
					} catch (err: unknown) {
						const msg = err instanceof Error ? err.message : "Failed";
						lines.push(`<strong>${student.name}</strong>: ${msg}`);
					}
				}
				if (lastStudent) {
					setMatchedStudent(lastStudent);
					setConfidence(lastConf);
				}
				setStatus("success");
				setMessage(
					matches.length > 1
						? `Attendance processed for ${matches.length} students.`
						: `Welcome, ${matches[0].student.name}!`,
				);
				await fetchSessionAttendance();
				await Swal.fire({
					icon: "success",
					title: matches.length > 1 ? "Attendance updated" : matches[0].student.name,
					html: `<div class="text-left text-sm space-y-1">${lines.join("<br/>")}</div>`,
				});
				setStatus("scanning");
			} catch (e) {
				console.error(e);
				setStatus("scanning");
			} finally {
				markingInProgressRef.current = false;
			}
		},
		[students, sessionId, sessionInfo, fetchSessionAttendance],
	);

	/**
	 * Capture current frame and mark attendance from it (user-triggered, one shot).
	 */
	const captureAndMarkAttendance = useCallback(async () => {
		if (captureCoolingRef.current) return;
		const video = videoRef.current;
		const canvas = canvasRef.current;
		if (!video || !canvas || !isScanning || attendanceMarkedRef.current) return;
		if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
			setMessage("Camera not ready. Wait a moment and try again.");
			return;
		}
		startCaptureCooldown();

		setCapturing(true);
		setError(null);
		try {
			const opts = new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.25 });
			const detections = await faceapi
				.detectAllFaces(video, opts)
				.withFaceLandmarks()
				.withFaceDescriptors();

			const displaySize = { width: video.videoWidth, height: video.videoHeight };
			canvas.width = displaySize.width;
			canvas.height = displaySize.height;
			const enrolled = students.filter(
				(s) => s.faceDescriptor && s.faceDescriptor.length === 128,
			);
			const { detections: fd, labels } = filterDetectionsByMinConfidenceAndUniqueStudents(
				detections,
				enrolled,
				DEFAULT_SETTINGS.matchThreshold,
				{ minConfidencePercent: MIN_MATCH_CONFIDENCE_PERCENT, dedupeSameStudent: true },
			);
			drawDetectionsWithNameLabels(canvas, fd, displaySize, labels);

			if (fd.length === 0) {
				setMessage("No face in the frame. Position your face and try again.");
				await Swal.fire({
					icon: "warning",
					title: "No face detected",
					text: "Position your face in the frame and try again.",
				});
			} else {
				const ok = fd.filter((d) => d.detection.score >= DEFAULT_SETTINGS.minConfidence);
				if (ok.length === 0) {
					setMessage("Face quality too low. Improve lighting and try again.");
					await Swal.fire({
						icon: "warning",
						title: "Low quality",
						text: "Face quality too low. Improve lighting and try again.",
					});
				} else if (ok.length === 1) {
					await attemptFaceMatch(ok[0].descriptor);
				} else {
					setMessage(`Recognized ${ok.length} people — marking each student...`);
					await attemptFaceMatchBatch(ok);
				}
			}
		} catch (err) {
			console.error("Capture error:", err);
			setMessage("Capture failed. Try again.");
			await Swal.fire({
				icon: "error",
				title: "Capture failed",
				text: "Something went wrong. Try again.",
			});
		} finally {
			setCapturing(false);
		}
	}, [isScanning, attemptFaceMatch, attemptFaceMatchBatch, startCaptureCooldown]);

	const clearUploadPreview = () => {
		if (uploadObjectUrlRef.current) {
			URL.revokeObjectURL(uploadObjectUrlRef.current);
			uploadObjectUrlRef.current = null;
		}
		setUploadPreviewUrl(null);
		if (uploadCanvasRef.current) {
			const ctx = uploadCanvasRef.current.getContext("2d");
			ctx?.clearRect(0, 0, uploadCanvasRef.current.width, uploadCanvasRef.current.height);
		}
	};

	const selectInputSource = (src: "camera" | "upload") => {
		if (src === "upload" && isScanning) {
			stopScanning();
		}
		if (src === "camera") {
			clearUploadPreview();
		}
		setInputSource(src);
		setMessage(
			src === "camera"
				? 'Click "Start camera" to begin.'
				: "Choose a photo — each recognized face can be marked for attendance (multiple people supported).",
		);
	};

	const onPickUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file?.type.startsWith("image/")) {
			void Swal.fire({ icon: "warning", title: "Invalid file", text: "Please choose an image." });
			return;
		}
		clearUploadPreview();
		const url = URL.createObjectURL(file);
		uploadObjectUrlRef.current = url;
		setUploadPreviewUrl(url);
	};

	/**
	 * Uploaded still image: draw labeled boxes, then mark attendance if exactly one recognized face.
	 */
	const processUploadAndMarkAttendance = async () => {
		if (uploadCoolingRef.current) return;
		const img = uploadImgRef.current;
		const canvas = uploadCanvasRef.current;
		if (!img?.complete || !img.naturalWidth || !canvas) {
			await Swal.fire({ icon: "warning", title: "No image", text: "Choose an image first." });
			return;
		}
		if (attendanceMarkedRef.current) return;
		startUploadCooldown();

		setCapturing(true);
		setError(null);
		try {
			const detections = await detectAllFacesLandmarksDescriptorsRobust(img);

			const displaySize = { width: img.naturalWidth, height: img.naturalHeight };
			canvas.width = displaySize.width;
			canvas.height = displaySize.height;
			const enrolled = students.filter(
				(s) => s.faceDescriptor && s.faceDescriptor.length === 128,
			);
			const { detections: fd, labels } = filterDetectionsByMinConfidenceAndUniqueStudents(
				detections,
				enrolled,
				DEFAULT_SETTINGS.matchThreshold,
				{ minConfidencePercent: MIN_MATCH_CONFIDENCE_PERCENT, dedupeSameStudent: true },
			);
			drawDetectionsWithNameLabels(canvas, fd, displaySize, labels);

			if (fd.length === 0) {
				setMessage("No face in the image.");
				await Swal.fire({
					icon: "warning",
					title: "No face detected",
					text: "Try another photo with a clear face.",
				});
			} else {
				const ok = fd.filter((d) => d.detection.score >= DEFAULT_SETTINGS.minConfidence);
				if (ok.length === 0) {
					setMessage("Face quality too low.");
					await Swal.fire({
						icon: "warning",
						title: "Low quality",
						text: "Improve lighting and try again.",
					});
				} else if (ok.length === 1) {
					await attemptFaceMatch(ok[0].descriptor);
				} else {
					setMessage(`Recognized ${ok.length} people on this photo — marking each student...`);
					await attemptFaceMatchBatch(ok);
				}
			}
		} catch (err) {
			console.error("Upload process error:", err);
			await Swal.fire({
				icon: "error",
				title: "Error",
				text: "Could not process the image.",
			});
		} finally {
			setCapturing(false);
		}
	};

	useEffect(() => {
		return () => {
			if (uploadObjectUrlRef.current) URL.revokeObjectURL(uploadObjectUrlRef.current);
		};
	}, []);

	/**
	 * Get status color for UI
	 */
	const getStatusColor = () => {
		switch (status) {
			case "success":
				return "text-green-400";
			case "error":
				return "text-red-400";
			case "processing":
			case "scanning":
				return "text-blue-400";
			default:
				return "text-gray-400";
		}
	};

	/**
	 * Get status icon
	 */
	const getStatusIcon = () => {
		switch (status) {
			case "success":
				return <FaCheckCircle className="w-6 h-6" />;
			case "error":
				return <FaExclamationTriangle className="w-6 h-6" />;
			case "scanning":
				return <FaVideo className="w-6 h-6 animate-pulse" />;
			default:
				return <FaVideo className="w-6 h-6" />;
		}
	};

	return (
		<div className="min-h-screen bg-dark-bg p-6">
			<div className="max-w-7xl mx-auto">
				{/* Header */}
				<div className="mb-8">
					{/* Back Button */}
					{sessionId && (
						<button
							onClick={() => navigate("/dashboard")}
							className="flex items-center gap-2 text-gray-400 hover:text-white mb-4 transition-colors"
						>
							<FaArrowLeft />
							Back to Dashboard
						</button>
					)}
					
					<div className="text-center">
						<h1 className="text-4xl font-bold text-white mb-2">
							Face Recognition Attendance System
						</h1>
						<p className="text-gray-400">
							Enterprise-grade attendance tracking with liveness detection
						</p>
						
						{/* Session Info */}
						{sessionInfo && (
							<div className="mt-4 inline-block bg-dark-card border border-dark-border rounded-lg px-6 py-3">
								<p className="text-white font-semibold">{sessionInfo.subject?.name}</p>
								<p className="text-gray-400 text-sm">
									{new Date(sessionInfo.date).toLocaleDateString()} • {sessionInfo.startTime}
								</p>
							</div>
						)}
					</div>
				</div>

				<div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
					{/* Video Feed Card */}
					<div className="lg:col-span-2">
						<div className="bg-dark-card border border-dark-border rounded-xl p-6">
							<h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
								<FaVideo />
								Camera or upload
							</h2>

							{status === "ready" && !isScanning && (
								<div className="flex flex-wrap gap-2 mb-4">
									<button
										type="button"
										onClick={() => selectInputSource("camera")}
										className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
											inputSource === "camera"
												? "bg-blue-600 text-white"
												: "bg-gray-700 text-gray-300 hover:bg-gray-600"
										}`}
									>
										<FaVideo className="inline mr-2" />
										Live camera
									</button>
									<button
										type="button"
										onClick={() => selectInputSource("upload")}
										className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
											inputSource === "upload"
												? "bg-blue-600 text-white"
												: "bg-gray-700 text-gray-300 hover:bg-gray-600"
										}`}
									>
										<FaUpload className="inline mr-2" />
										Upload image
									</button>
								</div>
							)}

							<input
								ref={uploadFileInputRef}
								type="file"
								accept="image/jpeg,image/png,image/webp,image/gif"
								className="hidden"
								onChange={onPickUploadFile}
							/>

							{status === "ready" && !isScanning && inputSource === "upload" ? (
								<>
									<div className="relative bg-black rounded-lg overflow-hidden min-h-[280px] flex items-center justify-center p-4">
										{uploadPreviewUrl ? (
											<div className="relative inline-block max-w-full">
												<img
													ref={uploadImgRef}
													src={uploadPreviewUrl}
													alt="Upload preview"
													className="block max-w-full max-h-[min(420px,60vh)] w-auto h-auto"
												/>
												<canvas
													ref={uploadCanvasRef}
													className="absolute left-0 top-0 w-full h-full pointer-events-none"
												/>
											</div>
										) : (
											<div className="text-center text-gray-500 py-16 px-4">
												<FaImage className="text-5xl mx-auto mb-4 opacity-40" />
												<p>Choose a photo — faces will be boxed with names.</p>
												<p className="text-sm mt-2 text-gray-600">Multiple people can be marked in one photo when recognized.</p>
											</div>
										)}
									</div>
									<div className="mt-4 flex flex-wrap gap-3">
										<button
											type="button"
											onClick={() => uploadFileInputRef.current?.click()}
											className="flex-1 min-w-[140px] bg-gray-700 hover:bg-gray-600 text-white font-medium py-3 px-6 rounded-lg transition-colors flex items-center justify-center gap-2"
										>
											<FaUpload /> Choose image
										</button>
										<button
											type="button"
											onClick={() => void processUploadAndMarkAttendance()}
											disabled={capturing || uploadCooling || !uploadPreviewUrl}
											className="flex-1 min-w-[180px] bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-medium py-3 px-6 rounded-lg transition-colors flex items-center justify-center gap-2"
										>
											{capturing ? (
												<>
													<span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />{" "}
													Processing...
												</>
											) : uploadCooling ? (
												<>Wait {uploadRemainingSec}s</>
											) : (
												<>
													<FaCamera /> Recognize &amp; mark attendance
												</>
											)}
										</button>
									</div>
								</>
							) : (
								<>
									<div className="relative bg-black rounded-lg overflow-hidden aspect-video">
										<video
											ref={videoRef}
											className="w-full h-full object-cover"
											playsInline
											muted
										/>
										<canvas
											ref={canvasRef}
											className="absolute top-0 left-0 w-full h-full"
										/>

										{!isScanning && (
											<div className="absolute inset-0 flex items-center justify-center bg-black/50">
												<div className="text-center">
													<FaVideo className="w-16 h-16 text-gray-500 mx-auto mb-4" />
													<p className="text-gray-400">
														{inputSource === "upload" ? "Switch to live camera or upload tab" : "Camera not active"}
													</p>
												</div>
											</div>
										)}
									</div>

									{/* Controls */}
									<div className="mt-4 flex flex-wrap gap-3">
										{!isScanning ? (
											<button
												onClick={startScanning}
												disabled={status !== "ready" || inputSource === "upload"}
												className="flex-1 min-w-[140px] bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-medium py-3 px-6 rounded-lg transition-colors flex items-center justify-center gap-2"
											>
												<FaVideo />
												Start camera
											</button>
										) : (
											<>
												<button
													onClick={captureAndMarkAttendance}
													disabled={capturing || captureCooling || attendanceMarkedRef.current}
													className="flex-1 min-w-[180px] bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-medium py-3 px-6 rounded-lg transition-colors flex items-center justify-center gap-2"
												>
													{capturing ? (
														<>
															<span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />{" "}
															Processing...
														</>
													) : captureCooling ? (
														<>Wait {captureRemainingSec}s</>
													) : (
														<>
															<FaCamera /> Capture to mark attendance
														</>
													)}
												</button>
												<button
													onClick={stopScanning}
													className="bg-red-600 hover:bg-red-700 text-white font-medium py-3 px-6 rounded-lg transition-colors flex items-center justify-center gap-2"
												>
													Stop
												</button>
											</>
										)}
									</div>
									{isScanning && (
										<p className="mt-2 text-gray-400 text-sm">
											Faces show a green box and name. Click <strong>Capture to mark attendance</strong> or wait for automatic recognition.
										</p>
									)}
								</>
							)}
						</div>
					</div>

					{/* Status and Info Card */}
					<div className="space-y-6">
						{/* Status Card */}
						<div className="bg-dark-card border border-dark-border rounded-xl p-6">
							<h3 className="text-lg font-semibold text-white mb-4">
								Status
							</h3>

							<div
								className={`flex items-center gap-3 mb-4 ${getStatusColor()}`}
							>
								{getStatusIcon()}
								<span className="font-medium capitalize">
									{status.replace("-", " ")}
								</span>
							</div>

							<p className="text-gray-300 text-sm mb-4">
								{message}
							</p>

							{error && (
								<div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 mb-4">
									<p className="text-red-400 text-sm">
										{error}
									</p>
								</div>
							)}

							{/* Model Loading Progress */}
							{status === "loading-models" &&
								modelProgress.length > 0 && (
									<div className="space-y-2">
										{modelProgress.map((prog) => (
											<div
												key={prog.model}
												className="flex items-center justify-between text-sm"
											>
												<span className="text-gray-400">
													{prog.model}
												</span>
												{prog.loaded ? (
													<FaCheckCircle className="text-green-500" />
												) : prog.error ? (
													<FaExclamationTriangle className="text-red-500" />
												) : (
													<div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
												)}
											</div>
										))}
									</div>
								)}
						</div>

						{/* Present in class — X out of Y + names */}
						{sessionId && sessionAttendance && (
							<div className="bg-dark-card border border-dark-border rounded-xl p-6">
								<h3 className="text-lg font-semibold text-white mb-3">
									Present in class
								</h3>
								<p className="text-gray-400 text-sm mb-3">
									{sessionAttendance.presentCount} out of {sessionAttendance.enrolledCount} students marked present
								</p>
								{sessionAttendance.list.length > 0 ? (
									<ul className="space-y-1.5 max-h-48 overflow-y-auto">
										{sessionAttendance.list.map((a: any, i: number) => (
											<li key={i} className="text-sm text-white flex items-center gap-2">
												<FaCheckCircle className="text-green-500 flex-shrink-0" />
												{a.name || a.student?.name || a.studentId || "—"}
											</li>
										))}
									</ul>
								) : (
									<p className="text-gray-500 text-sm">No one marked yet.</p>
								)}
							</div>
						)}

						{/* Matched Student Card */}
						{matchedStudent && status === "success" && (
							<div className="bg-dark-card border border-green-500/30 rounded-xl p-6">
								<h3 className="text-lg font-semibold text-white mb-4">
									Recognized Student
								</h3>

								<div className="space-y-2">
									<div>
										<p className="text-gray-400 text-sm">
											Name
										</p>
										<p className="text-white font-semibold">
											{matchedStudent.name}
										</p>
									</div>
									<div>
										<p className="text-gray-400 text-sm">
											Student ID
										</p>
										<p className="text-white">
											{matchedStudent.rollNumber}
										</p>
									</div>
									<div>
										<p className="text-gray-400 text-sm">
											Department
										</p>
										<p className="text-white">
											{matchedStudent.department}
										</p>
									</div>
									<div>
										<p className="text-gray-400 text-sm">
											Confidence
										</p>
										<p className="text-green-400 font-semibold">
											{confidence.toFixed(1)}%
										</p>
									</div>
								</div>
							</div>
						)}

						{/* System Info */}
						<div className="bg-dark-card border border-dark-border rounded-xl p-6">
							<h3 className="text-lg font-semibold text-white mb-4">
								System Info
							</h3>

							<div className="space-y-2 text-sm">
								<div className="flex justify-between">
									<span className="text-gray-400">
										Registered Students:
									</span>
									<span className="text-white font-semibold">
										{students.length}
									</span>
								</div>
								<div className="flex justify-between">
									<span className="text-gray-400">
										Match Threshold:
									</span>
									<span className="text-white">
										{DEFAULT_SETTINGS.matchThreshold}
									</span>
								</div>
								<div className="flex justify-between">
									<span className="text-gray-400">
										Min match confidence:
									</span>
									<span className="text-white">
										{MIN_MATCH_CONFIDENCE_PERCENT}%
									</span>
								</div>
								<div className="flex justify-between">
									<span className="text-gray-400">
										Min Confidence:
									</span>
									<span className="text-white">
										{DEFAULT_SETTINGS.minConfidence}
									</span>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
};

export default AttendanceScanner;
