import React, { useState, useRef, useEffect, useCallback } from "react";
import axios from "axios";
import * as faceapi from "face-api.js";
import { toast } from "react-toastify";
import {
	FaVideo,
	FaStop,
	FaUser,
	FaIdBadge,
	FaCheckCircle,
	FaCamera,
	FaUpload,
	FaImage,
} from "react-icons/fa";
import {
	loadFaceApiModels,
	initializeWebcam,
	stopWebcam,
	drawDetectionsWithNameLabels,
	detectAllFacesLandmarksDescriptorsRobust,
	filterDetectionsByMinConfidenceAndUniqueStudents,
	MIN_MATCH_CONFIDENCE_PERCENT,
} from "../utils/faceDetection";
import { useCaptureCooldown } from "../hooks/useCaptureCooldown";

const API = "/api";
const MATCH_THRESHOLD = 0.6;
const MIN_DETECTION_SCORE = 0.4;

function authHeader() {
	const t = localStorage.getItem("token");
	return t ? { Authorization: `Bearer ${t}` } : {};
}

interface Student {
	_id: string;
	name: string;
	email: string;
	rollNumber: string;
	faceDescriptor?: number[];
}

type InputMode = "camera" | "upload";

interface FaceMatchRow {
	student: Student | null;
	confidence: number;
}

/**
 * Camera capture or uploaded image: detect faces, draw boxes with names, show results.
 */
const IdentifyStudent: React.FC = () => {
	const videoRef = useRef<HTMLVideoElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const uploadImgRef = useRef<HTMLImageElement>(null);
	const uploadCanvasRef = useRef<HTMLCanvasElement>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);
	const streamRef = useRef<MediaStream | null>(null);
	const uploadObjectUrlRef = useRef<string | null>(null);

	const [enrolledStudents, setEnrolledStudents] = useState<Student[]>([]);
	const [modelsLoaded, setModelsLoaded] = useState(false);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [cameraOn, setCameraOn] = useState(false);
	const [inputMode, setInputMode] = useState<InputMode>("camera");
	const [message, setMessage] = useState("Loading...");
	const [capturing, setCapturing] = useState(false);
	const [matchRows, setMatchRows] = useState<FaceMatchRow[]>([]);
	const [uploadPreviewUrl, setUploadPreviewUrl] = useState<string | null>(null);
	const {
		isCooling: captureCooling,
		remainingSec: captureRemainingSec,
		startCooldown: startCaptureCooldown,
	} = useCaptureCooldown(3500);
	const {
		isCooling: analyzeCooling,
		remainingSec: analyzeRemainingSec,
		startCooldown: startAnalyzeCooldown,
	} = useCaptureCooldown(3500);
	const captureCoolingRef = useRef(captureCooling);
	const analyzeCoolingRef = useRef(analyzeCooling);
	captureCoolingRef.current = captureCooling;
	analyzeCoolingRef.current = analyzeCooling;

	const clearUploadPreview = useCallback(() => {
		if (uploadObjectUrlRef.current) {
			URL.revokeObjectURL(uploadObjectUrlRef.current);
			uploadObjectUrlRef.current = null;
		}
		setUploadPreviewUrl(null);
		if (uploadCanvasRef.current) {
			const ctx = uploadCanvasRef.current.getContext("2d");
			ctx?.clearRect(0, 0, uploadCanvasRef.current.width, uploadCanvasRef.current.height);
		}
	}, []);

	useEffect(() => {
		let cancelled = false;
		const init = async () => {
			try {
				setMessage("Loading face recognition models...");
				await loadFaceApiModels();
				if (cancelled) return;
				setModelsLoaded(true);

				setMessage("Loading students...");
				const r = await axios.get(`${API}/students`, { headers: authHeader() });
				const list: Student[] = r.data?.data || [];
				const withFace = list.filter((s) => s.faceDescriptor && s.faceDescriptor.length === 128);
				setEnrolledStudents(withFace);
				if (withFace.length === 0) {
					setError("No students with enrolled faces. Enroll faces in Face Enrollment first.");
				} else {
					setMessage("Choose camera or upload an image, then capture / analyze.");
				}
			} catch (e: any) {
				if (!cancelled) {
					setError(e.response?.data?.message || e.message || "Failed to load");
					toast.error("Failed to initialize");
				}
			} finally {
				if (!cancelled) setLoading(false);
			}
		};
		init();
		return () => {
			cancelled = true;
			stopWebcam(streamRef.current);
		};
	}, []);

	const runIdentification = useCallback(
		async (source: HTMLVideoElement | HTMLImageElement, canvas: HTMLCanvasElement) => {
			const detections =
				source instanceof HTMLImageElement
					? await detectAllFacesLandmarksDescriptorsRobust(source)
					: await faceapi
							.detectAllFaces(
								source,
								new faceapi.TinyFaceDetectorOptions({
									inputSize: 416,
									scoreThreshold: 0.2,
								}),
							)
							.withFaceLandmarks()
							.withFaceDescriptors();

			const w = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
			const h = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
			const displaySize = { width: w, height: h };
			canvas.width = displaySize.width;
			canvas.height = displaySize.height;

			const {
				detections: filteredDets,
				labels,
				rows: matchRowsData,
			} = filterDetectionsByMinConfidenceAndUniqueStudents(
				detections,
				enrolledStudents,
				MATCH_THRESHOLD,
				{ minConfidencePercent: MIN_MATCH_CONFIDENCE_PERCENT, dedupeSameStudent: true },
			);
			drawDetectionsWithNameLabels(canvas, filteredDets, displaySize, labels);

			const rows: FaceMatchRow[] = matchRowsData.map((r) => ({
				student: r.student as Student | null,
				confidence: r.confidence,
			}));
			setMatchRows(rows);

			if (filteredDets.length === 0) {
				setMessage("No face found. Try another image or better lighting.");
				toast.info("No face detected.");
			} else if (filteredDets.length === 1) {
				const d = filteredDets[0];
				if (d.detection.score < MIN_DETECTION_SCORE) {
					setMessage("Face quality too low. Improve lighting and try again.");
					toast.warning("Face quality low.");
				} else if (rows[0].student) {
					setMessage(`Identified: ${rows[0].student.name} (${rows[0].confidence}% confidence)`);
					toast.success(`Identified: ${rows[0].student.name}`);
				} else {
					setMessage(
						`No match at ≥${MIN_MATCH_CONFIDENCE_PERCENT}% confidence. Enroll in Face Enrollment or improve lighting.`,
					);
					toast.info("Not recognized.");
				}
			} else {
				const names = rows
					.filter((r) => r.student)
					.map((r) => r.student!.name)
					.join(", ");
				setMessage(
					names
						? `Multiple faces: ${names}${rows.some((r) => !r.student) ? " (some unknown or below min confidence)" : ""}`
						: "Multiple faces — none matched at ≥60% confidence.",
				);
				toast.info(`${filteredDets.length} face(s) shown after deduplication.`);
			}
		},
		[enrolledStudents],
	);

	const captureAndIdentify = useCallback(async () => {
		if (captureCoolingRef.current) return;
		const video = videoRef.current;
		const canvas = canvasRef.current;
		if (!video || !canvas || !cameraOn || enrolledStudents.length === 0) return;
		if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
			toast.error("Camera not ready. Wait a moment and try again.");
			return;
		}
		startCaptureCooldown();

		setCapturing(true);
		setMatchRows([]);

		try {
			await runIdentification(video, canvas);
		} catch (err) {
			console.error("Detection error:", err);
			toast.error("Identification failed. Try again.");
			setMessage("Something went wrong. Try again.");
		} finally {
			setCapturing(false);
		}
	}, [cameraOn, enrolledStudents, runIdentification, startCaptureCooldown]);

	const analyzeUploadedImage = useCallback(async () => {
		if (analyzeCoolingRef.current) return;
		const img = uploadImgRef.current;
		const canvas = uploadCanvasRef.current;
		if (!img?.complete || !img.naturalWidth || !canvas || enrolledStudents.length === 0) {
			toast.error("Load an image first.");
			return;
		}
		startAnalyzeCooldown();

		setCapturing(true);
		setMatchRows([]);

		try {
			await runIdentification(img, canvas);
		} catch (err) {
			console.error("Upload identify error:", err);
			toast.error("Could not analyze image.");
			setMessage("Analysis failed. Try another image.");
		} finally {
			setCapturing(false);
		}
	}, [enrolledStudents, runIdentification, startAnalyzeCooldown]);

	const onPickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file?.type.startsWith("image/")) {
			toast.error("Please choose an image file.");
			return;
		}
		clearUploadPreview();
		const url = URL.createObjectURL(file);
		uploadObjectUrlRef.current = url;
		setUploadPreviewUrl(url);
		setMatchRows([]);
		setMessage("Image loaded. Click Analyze image.");
	};

	useEffect(() => {
		return () => {
			if (uploadObjectUrlRef.current) URL.revokeObjectURL(uploadObjectUrlRef.current);
		};
	}, []);

	const startCamera = useCallback(async () => {
		if (!videoRef.current || !modelsLoaded) return;
		try {
			const stream = await initializeWebcam(videoRef.current, 640, 480);
			streamRef.current = stream;
			setMatchRows([]);
			setCameraOn(true);
			setMessage("Position your face, then click Capture photo.");
		} catch (e: any) {
			toast.error(e.message || "Could not start camera");
		}
	}, [modelsLoaded]);

	const stopCamera = useCallback(() => {
		stopWebcam(streamRef.current);
		streamRef.current = null;
		setCameraOn(false);
		setMessage("Start camera or upload an image to identify.");
		if (canvasRef.current) {
			const ctx = canvasRef.current.getContext("2d");
			ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
		}
	}, []);

	const switchMode = (mode: InputMode) => {
		if (mode === "camera" && cameraOn) return;
		if (mode === "upload") stopCamera();
		if (mode === "camera") clearUploadPreview();
		setInputMode(mode);
		setMatchRows([]);
		setMessage(
			mode === "camera"
				? "Start the camera, then capture."
				: "Choose a photo with visible face(s), then analyze.",
		);
	};

	if (loading) {
		return (
			<div className="flex items-center justify-center py-20">
				<div className="text-slate-400 flex items-center gap-3">
					<span className="inline-block w-6 h-6 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
					{message}
				</div>
			</div>
		);
	}

	if (error) {
		return (
			<div>
				<h2 className="text-2xl font-bold mb-6">Identify Student</h2>
				<div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-6 text-amber-200">{error}</div>
			</div>
		);
	}

	return (
		<div>
			<h2 className="text-2xl font-bold mb-6">Identify Student</h2>
			<p className="text-slate-400 mb-4">
				Use the camera or <strong>upload an image</strong>. 				Uploaded group photos use an enhanced detector (SSD + high-res tiny + contrast boost). Matches need at least{" "}
				<strong>{MIN_MATCH_CONFIDENCE_PERCENT}%</strong> confidence; the same student cannot appear twice on one image. No attendance
				is recorded.{" "}
				{enrolledStudents.length} student(s) with enrolled faces.
			</p>

			<div className="flex flex-wrap gap-2 mb-6">
				<button
					type="button"
					onClick={() => switchMode("camera")}
					disabled={cameraOn}
					className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
						inputMode === "camera" ? "bg-blue-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"
					}`}
				>
					<FaVideo /> Camera
				</button>
				<button
					type="button"
					onClick={() => switchMode("upload")}
					disabled={cameraOn}
					className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
						inputMode === "upload" ? "bg-blue-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"
					}`}
				>
					<FaUpload /> Upload image
				</button>
			</div>

			<div className="grid lg:grid-cols-2 gap-6">
				{/* Camera or upload */}
				<div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
					<input
						ref={fileInputRef}
						type="file"
						accept="image/jpeg,image/png,image/webp,image/gif"
						className="hidden"
						onChange={onPickImage}
					/>

					{inputMode === "camera" ? (
						<>
							<div className="aspect-video bg-slate-900 relative">
								<video
									ref={videoRef}
									className="w-full h-full object-cover"
									playsInline
									muted
									style={{ transform: "scaleX(-1)" }}
								/>
								<canvas
									ref={canvasRef}
									className="absolute inset-0 w-full h-full object-cover pointer-events-none"
									style={{ transform: "scaleX(-1)" }}
								/>
								{!cameraOn && (
									<div className="absolute inset-0 flex items-center justify-center bg-slate-900/80">
										<button
											onClick={startCamera}
											className="flex items-center gap-2 bg-blue-500 hover:bg-blue-600 px-6 py-3 rounded-xl font-medium transition-colors"
										>
											<FaVideo /> Start camera
										</button>
									</div>
								)}
							</div>
							<div className="p-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-700">
								<span className="text-slate-400 text-sm">{message}</span>
								<div className="flex items-center gap-2">
									{cameraOn && (
										<button
											onClick={captureAndIdentify}
											disabled={capturing || captureCooling}
											className="flex items-center gap-2 bg-green-500 hover:bg-green-600 disabled:opacity-50 px-4 py-2 rounded-lg font-medium text-sm transition-colors"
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
													<FaCamera /> Capture photo
												</>
											)}
										</button>
									)}
									{cameraOn && (
										<button
											onClick={stopCamera}
											className="flex items-center gap-2 text-slate-400 hover:text-white text-sm px-3 py-2"
										>
											<FaStop /> Stop
										</button>
									)}
								</div>
							</div>
						</>
					) : (
						<>
							<div className="min-h-[240px] bg-slate-900 flex items-center justify-center p-4">
								{uploadPreviewUrl ? (
									<div className="relative inline-block max-w-full">
										<img
											ref={uploadImgRef}
											src={uploadPreviewUrl}
											alt="Upload preview"
											className="block max-w-full max-h-[min(480px,70vh)] w-auto h-auto"
										/>
										<canvas
											ref={uploadCanvasRef}
											className="absolute left-0 top-0 w-full h-full pointer-events-none"
										/>
									</div>
								) : (
									<div className="text-center text-slate-500 py-12 px-4">
										<FaImage className="text-4xl mx-auto mb-3 opacity-50" />
										<p>No image selected.</p>
									</div>
								)}
							</div>
							<div className="p-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-700">
								<span className="text-slate-400 text-sm">{message}</span>
								<div className="flex flex-wrap gap-2">
									<button
										type="button"
										onClick={() => fileInputRef.current?.click()}
										className="flex items-center gap-2 bg-slate-600 hover:bg-slate-500 px-4 py-2 rounded-lg font-medium text-sm"
									>
										<FaUpload /> Choose image
									</button>
									<button
										type="button"
										onClick={analyzeUploadedImage}
										disabled={capturing || analyzeCooling || !uploadPreviewUrl}
										className="flex items-center gap-2 bg-green-500 hover:bg-green-600 disabled:opacity-50 px-4 py-2 rounded-lg font-medium text-sm"
									>
										{capturing ? (
											<>
												<span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />{" "}
												Analyzing...
											</>
										) : analyzeCooling ? (
											<>Wait {analyzeRemainingSec}s</>
										) : (
											<>
												<FaCamera /> Analyze image
											</>
										)}
									</button>
								</div>
							</div>
						</>
					)}
				</div>

				{/* Result */}
				<div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
					<h3 className="text-lg font-semibold text-slate-300 mb-4">Result</h3>
					{matchRows.length > 0 ? (
						<ul className="space-y-3">
							{matchRows.map((row, i) => (
								<li
									key={i}
									className={`p-4 rounded-xl border ${
										row.student
											? "bg-green-500/10 border-green-500/30"
											: "bg-amber-500/10 border-amber-500/30"
									}`}
								>
									{row.student ? (
										<div className="flex items-start gap-3">
											<FaCheckCircle className="text-green-400 text-xl flex-shrink-0 mt-0.5" />
											<div className="min-w-0">
												<p className="text-xl font-bold text-white">{row.student.name}</p>
												<p className="text-slate-300 flex items-center gap-2 mt-1 text-sm">
													<FaIdBadge className="text-slate-500" /> Roll: {row.student.rollNumber || "—"}
												</p>
												<p className="text-slate-500 text-xs mt-1 truncate">{row.student.email}</p>
												<p className="text-green-400 font-medium mt-2">Match confidence: {row.confidence}%</p>
											</div>
										</div>
									) : (
										<div className="flex items-center gap-2 text-amber-200">
											<span className="font-medium">Face {i + 1}:</span> Unknown / not enrolled ({row.confidence}%)
										</div>
									)}
								</li>
							))}
						</ul>
					) : (
						<div className="flex items-center gap-3 p-4 bg-slate-700/50 border border-slate-600 rounded-xl text-slate-400">
							<FaUser className="text-slate-500 text-2xl flex-shrink-0" />
							<div>
								<p className="font-medium text-slate-300">No result yet</p>
								<p className="text-sm mt-1">
									Use the camera or upload an image, then capture or analyze to see names on faces and details here.
								</p>
							</div>
						</div>
					)}
				</div>
			</div>
		</div>
	);
};

export default IdentifyStudent;
