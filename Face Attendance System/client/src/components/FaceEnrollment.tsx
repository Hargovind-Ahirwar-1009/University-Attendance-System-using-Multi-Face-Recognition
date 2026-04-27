import React, { useState, useRef, useEffect, useCallback } from "react";
import axios from "axios";
import * as faceapi from "face-api.js";
import { toast } from "react-toastify";
import {
	FaCamera,
	FaCheckCircle,
	FaTimesCircle,
	FaUser,
	FaRedo,
	FaSave,
	FaSpinner,
	FaTimes,
	FaUpload,
} from "react-icons/fa";
import { loadFaceApiModels, detectAllFacesLandmarksDescriptorsRobust } from "../utils/faceDetection";
import { useCaptureCooldown } from "../hooks/useCaptureCooldown";

const API = "/api";
function authHeader() {
	const t = localStorage.getItem("token");
	return t ? { Authorization: `Bearer ${t}` } : {};
}

interface Student {
	_id: string;
	name: string;
	email: string;
	rollNumber: string;
	department?: string;
	faceDescriptor?: number[];
	photo?: string | null;
}

/** Resize to max dimension and JPEG-compress for storing on the student profile */
function imageToProfileJpegDataUrl(source: HTMLImageElement | HTMLVideoElement, maxDim = 400): string {
	const w0 = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
	const h0 = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
	if (!w0 || !h0) return "";
	let w = w0;
	let h = h0;
	if (w > maxDim || h > maxDim) {
		const scale = maxDim / Math.max(w, h);
		w = Math.round(w * scale);
		h = Math.round(h * scale);
	}
	const c = document.createElement("canvas");
	c.width = w;
	c.height = h;
	const ctx = c.getContext("2d");
	if (!ctx) return "";
	ctx.drawImage(source, 0, 0, w, h);
	return c.toDataURL("image/jpeg", 0.85);
}

type EnrollStep = "select" | "camera" | "done";

const FaceEnrollment: React.FC = () => {
	const videoRef = useRef<HTMLVideoElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);
	const streamRef = useRef<MediaStream | null>(null);
	const animFrameRef = useRef<number | null>(null);

	const [students, setStudents] = useState<Student[]>([]);
	const [loadingStudents, setLoadingStudents] = useState(true);
	const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
	const [step, setStep] = useState<EnrollStep>("select");
	const [modelsLoaded, setModelsLoaded] = useState(false);
	const [modelsLoading, setModelsLoading] = useState(false);
	const [cameraReady, setCameraReady] = useState(false);
	const [capturedDescriptor, setCapturedDescriptor] = useState<number[] | null>(null);
	const [saving, setSaving] = useState(false);
	const [faceDetected, setFaceDetected] = useState(false);
	const [message, setMessage] = useState("Position your face in the frame");
	const [search, setSearch] = useState("");
	const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
	const [processingUpload, setProcessingUpload] = useState(false);
	/** JPEG data URL sent with save (from webcam frame or uploaded image) */
	const [profilePhotoDataUrl, setProfilePhotoDataUrl] = useState<string | null>(null);
	const {
		isCooling: captureCooling,
		remainingSec: captureRemainingSec,
		startCooldown: startCaptureCooldown,
	} = useCaptureCooldown(3500);
	const captureCoolingRef = useRef(false);
	captureCoolingRef.current = captureCooling;

	const revokePreview = useCallback(() => {
		setPreviewImageUrl(null);
	}, []);

	useEffect(() => {
		return () => {
			if (previewImageUrl) URL.revokeObjectURL(previewImageUrl);
		};
	}, [previewImageUrl]);

	// Load students
	useEffect(() => {
		axios.get(`${API}/students`, { headers: authHeader() })
			.then((r) => setStudents(r.data.data || []))
			.catch(() => toast.error("Failed to load students"))
			.finally(() => setLoadingStudents(false));
	}, []);

	// Load models when entering camera step
	const loadModels = useCallback(async () => {
		if (modelsLoaded) return;
		setModelsLoading(true);
		try {
			await loadFaceApiModels();
			setModelsLoaded(true);
		} catch {
			toast.error("Failed to load face recognition models");
		} finally {
			setModelsLoading(false);
		}
	}, [modelsLoaded]);

	// Start camera
	const startCamera = useCallback(async () => {
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" } });
			streamRef.current = stream;
			if (videoRef.current) {
				videoRef.current.srcObject = stream;
				await videoRef.current.play();
				setCameraReady(true);
			}
		} catch {
			toast.error("Could not access camera. Please allow camera permissions.");
		}
	}, []);

	// Stop camera
	const stopCamera = useCallback(() => {
		if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
		if (streamRef.current) {
			streamRef.current.getTracks().forEach((t) => t.stop());
			streamRef.current = null;
		}
		setCameraReady(false);
	}, []);

	// Enter camera step
	const enterCameraStep = useCallback(async (student: Student) => {
		setSelectedStudent(student);
		setStep("camera");
		setCapturedDescriptor(null);
		setFaceDetected(false);
		setPreviewImageUrl(null);
		setProfilePhotoDataUrl(null);
		setMessage("Loading AI models...");
		await loadModels();
		await startCamera();
		setMessage("Position your face in the frame");
	}, [loadModels, startCamera]);

	// Lenient detector options so faces are detected more reliably during enrollment
	const detectorOptions = new faceapi.TinyFaceDetectorOptions({
		inputSize: 224,
		scoreThreshold: 0.25,
	});

	// Face detection loop
	useEffect(() => {
		if (step !== "camera" || !cameraReady || !modelsLoaded || capturedDescriptor) return;

		let running = true;
		const detect = async () => {
			if (!running || !videoRef.current || !canvasRef.current) return;
			const video = videoRef.current;
			const canvas = canvasRef.current;

			// Only run detection when video has valid dimensions (avoid "not detected" on first frames)
			if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
				if (running) animFrameRef.current = requestAnimationFrame(detect);
				return;
			}

			canvas.width = video.videoWidth;
			canvas.height = video.videoHeight;

			try {
				const detections = await faceapi
					.detectAllFaces(video, detectorOptions)
					.withFaceLandmarks()
					.withFaceDescriptors();

				const ctx = canvas.getContext("2d");
				if (ctx) {
					ctx.clearRect(0, 0, canvas.width, canvas.height);
					if (detections.length > 0) {
						const box = detections[0].detection.box;
						ctx.strokeStyle = "#22c55e";
						ctx.lineWidth = 2;
						ctx.strokeRect(box.x, box.y, box.width, box.height);
						setFaceDetected(true);
						setMessage("Face detected! Click Capture to save.");
					} else {
						setFaceDetected(false);
						setMessage("Position your face in the frame. Ensure good lighting and face the camera.");
					}
				}
			} catch {
				// Ignore single-frame errors; next frame will retry
			}

			if (running) animFrameRef.current = requestAnimationFrame(detect);
		};

		detect();
		return () => { running = false; };
	}, [step, cameraReady, modelsLoaded, capturedDescriptor]);

	// Cleanup on unmount
	useEffect(() => {
		return () => {
			stopCamera();
		};
	}, [stopCamera]);

	const handleCapture = async () => {
		if (captureCoolingRef.current) return;
		if (!videoRef.current || !modelsLoaded) return;
		const video = videoRef.current;
		if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
			toast.error("Camera not ready. Wait for the video to load.");
			return;
		}
		startCaptureCooldown();
		setMessage("Capturing face...");
		const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.25 });
		const detections = await faceapi
			.detectAllFaces(video, options)
			.withFaceLandmarks()
			.withFaceDescriptors();

		if (detections.length === 0) {
			toast.error("No face detected. Try better lighting and face the camera directly.");
			setMessage("No face detected. Try again.");
			return;
		}
		if (detections.length > 1) {
			toast.error("Multiple faces detected. Only one person should be in frame.");
			setMessage("Multiple faces. Please ensure only one person is visible.");
			return;
		}

		const descriptor = Array.from(detections[0].descriptor);
		setCapturedDescriptor(descriptor);
		setProfilePhotoDataUrl(imageToProfileJpegDataUrl(video) || null);
		revokePreview();
		stopCamera();
		setMessage("Face captured! Save to enroll or retake.");
	};

	const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file || !modelsLoaded) return;
		if (!file.type.startsWith("image/")) {
			toast.error("Please choose an image file (JPEG, PNG, or WebP).");
			return;
		}
		setProcessingUpload(true);
		setMessage("Reading photo...");
		stopCamera();
		setFaceDetected(false);

		const url = URL.createObjectURL(file);
		const img = new Image();
		img.crossOrigin = "anonymous";

		const failAndMaybeRestartCamera = async (msg: string) => {
			toast.error(msg);
			URL.revokeObjectURL(url);
			setMessage("Position your face in the frame");
			setProcessingUpload(false);
			await startCamera();
		};

		img.onload = async () => {
			try {
				const detections = await detectAllFacesLandmarksDescriptorsRobust(img);

				if (detections.length === 0) {
					await failAndMaybeRestartCamera(
						"No face detected in that image. Use a clear, front-facing photo with good lighting."
					);
					return;
				}
				if (detections.length > 1) {
					await failAndMaybeRestartCamera("Multiple faces in the image. Use a photo with only one person.");
					return;
				}

				setPreviewImageUrl(url);
				setCapturedDescriptor(Array.from(detections[0].descriptor));
				setProfilePhotoDataUrl(imageToProfileJpegDataUrl(img) || null);
				setMessage("Face captured from photo! Save to enroll or retake.");
			} catch {
				await failAndMaybeRestartCamera("Could not process that image. Try a different file.");
			} finally {
				setProcessingUpload(false);
			}
		};

		img.onerror = async () => {
			await failAndMaybeRestartCamera("Could not load that image file.");
		};

		img.src = url;
	};

	const handleSave = async () => {
		if (!selectedStudent || !capturedDescriptor) return;
		setSaving(true);
		try {
			const payload: { faceDescriptor: number[]; photo?: string } = { faceDescriptor: capturedDescriptor };
			if (profilePhotoDataUrl) payload.photo = profilePhotoDataUrl;
			const r = await axios.put(`${API}/students/${selectedStudent._id}/face`, payload, { headers: authHeader() });
			const updated = r.data?.data as Student | undefined;
			toast.success(`Face enrolled for ${selectedStudent.name}!`);
			setStudents((prev) =>
				prev.map((s) => {
					if (s._id !== selectedStudent._id) return s;
					if (updated) return { ...s, faceDescriptor: updated.faceDescriptor, photo: updated.photo };
					return {
						...s,
						faceDescriptor: capturedDescriptor,
						...(profilePhotoDataUrl ? { photo: profilePhotoDataUrl } : {}),
					};
				})
			);
			setPreviewImageUrl(null);
			setProfilePhotoDataUrl(null);
			setStep("done");
		} catch (e: any) {
			toast.error(e.response?.data?.message || "Failed to save face descriptor");
		} finally {
			setSaving(false);
		}
	};

	const handleRetake = async () => {
		setCapturedDescriptor(null);
		setProfilePhotoDataUrl(null);
		revokePreview();
		setFaceDetected(false);
		setMessage("Position your face in the frame");
		await startCamera();
	};

	const handleReset = () => {
		stopCamera();
		revokePreview();
		setProfilePhotoDataUrl(null);
		setStep("select");
		setSelectedStudent(null);
		setCapturedDescriptor(null);
		setFaceDetected(false);
	};

	const filteredStudents = students.filter((s) =>
		s.name.toLowerCase().includes(search.toLowerCase()) ||
		s.rollNumber?.toLowerCase().includes(search.toLowerCase()) ||
		s.email?.toLowerCase().includes(search.toLowerCase())
	);

	// ── render ──
	return (
		<div>
			<div className="flex items-center justify-between mb-6">
				<div>
					<h2 className="text-2xl font-bold">Face Enrollment</h2>
					<p className="text-slate-400 text-sm mt-1">Register students' face IDs for the attendance system</p>
				</div>
				{step !== "select" && (
					<button onClick={handleReset} className="flex items-center gap-2 text-slate-400 hover:text-white border border-slate-700 hover:border-slate-500 px-3 py-2 rounded-lg text-sm transition-all">
						<FaTimes className="text-xs" /> Close Camera
					</button>
				)}
			</div>

			{/* STEP: SELECT STUDENT */}
			{step === "select" && (
				<div>
					{/* Search */}
					<div className="mb-4">
						<input
							type="text"
							value={search}
							onChange={(e) => setSearch(e.target.value)}
							placeholder="Search by name, roll number, or email..."
							className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-sm"
						/>
					</div>

					{loadingStudents ? (
						<div className="text-slate-400 text-center py-10 flex items-center justify-center gap-2">
							<FaSpinner className="animate-spin" /> Loading students...
						</div>
					) : (
						<div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
							{filteredStudents.map((s) => {
								const enrolled = s.faceDescriptor && s.faceDescriptor.length === 128;
								return (
									<div key={s._id} className={`bg-slate-800 border rounded-xl p-4 transition-all ${enrolled ? "border-green-500/30" : "border-slate-700 hover:border-blue-500/40"}`}>
										<div className="flex items-start justify-between mb-3">
											<div className="w-10 h-10 bg-slate-700 rounded-full flex items-center justify-center overflow-hidden shrink-0">
												{s.photo ? (
													<img src={s.photo} alt="" className="w-full h-full object-cover" />
												) : (
													<FaUser className="text-slate-400" />
												)}
											</div>
											{enrolled ? (
												<span className="flex items-center gap-1 text-xs text-green-400 bg-green-500/10 px-2 py-1 rounded-full">
													<FaCheckCircle className="text-xs" /> Enrolled
												</span>
											) : (
												<span className="flex items-center gap-1 text-xs text-red-400 bg-red-500/10 px-2 py-1 rounded-full">
													<FaTimesCircle className="text-xs" /> Not Enrolled
												</span>
											)}
										</div>
										<h3 className="font-semibold text-sm">{s.name}</h3>
										<p className="text-slate-400 text-xs">{s.rollNumber}</p>
										<p className="text-slate-500 text-xs truncate">{s.email}</p>
										<button
											onClick={() => enterCameraStep(s)}
											className={`w-full mt-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
												enrolled
													? "bg-slate-700 hover:bg-slate-600 text-slate-300"
													: "bg-blue-500 hover:bg-blue-600 text-white"
											}`}
										>
											<FaCamera className="text-xs" />
											{enrolled ? "Re-enroll Face" : "Enroll Face"}
										</button>
									</div>
								);
							})}
							{filteredStudents.length === 0 && (
								<p className="text-slate-500 col-span-3 text-center py-10">
									{search ? "No students match your search." : "No students registered yet."}
								</p>
							)}
						</div>
					)}
				</div>
			)}

			{/* STEP: CAMERA */}
			{step === "camera" && selectedStudent && (
				<div className="max-w-2xl mx-auto">
					<div className="bg-slate-800 border border-slate-700 rounded-2xl p-6">
						<div className="flex items-center gap-3 mb-5">
							<div className="w-10 h-10 bg-slate-700 rounded-full flex items-center justify-center">
								<FaUser className="text-slate-400" />
							</div>
							<div>
								<h3 className="font-semibold">{selectedStudent.name}</h3>
								<p className="text-slate-400 text-sm">{selectedStudent.rollNumber}</p>
							</div>
						</div>

						{/* Camera or uploaded preview */}
						<div className="relative bg-black rounded-xl overflow-hidden mb-4 aspect-video">
							<input
								ref={fileInputRef}
								type="file"
								accept="image/jpeg,image/png,image/webp,image/gif"
								className="hidden"
								onChange={handleImageFile}
							/>
							{previewImageUrl ? (
								<img src={previewImageUrl} alt="Enrollment preview" className="w-full h-full object-contain bg-black" />
							) : (
								<>
									<video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
									<canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
								</>
							)}

							{(modelsLoading || !cameraReady || processingUpload) && !capturedDescriptor && (
								<div className="absolute inset-0 flex items-center justify-center bg-slate-900/80">
									<div className="text-center">
										<FaSpinner className="animate-spin text-blue-400 text-3xl mx-auto mb-2" />
										<p className="text-slate-300 text-sm">
											{modelsLoading
												? "Loading AI models..."
												: processingUpload
													? "Processing photo..."
													: "Starting camera..."}
										</p>
									</div>
								</div>
							)}

							{capturedDescriptor && (
								<div className="absolute inset-0 flex items-center justify-center bg-green-500/20 pointer-events-none">
									<div className="text-center">
										<FaCheckCircle className="text-green-400 text-5xl mx-auto mb-2" />
										<p className="text-white font-semibold">Face Captured!</p>
									</div>
								</div>
							)}
						</div>

						{/* Status message */}
						<div className={`flex items-center gap-2 text-sm mb-5 px-4 py-2.5 rounded-lg ${faceDetected && !capturedDescriptor && !previewImageUrl ? "bg-green-500/10 text-green-400" : "bg-slate-700 text-slate-300"}`}>
							{faceDetected && !capturedDescriptor && !previewImageUrl ? <FaCheckCircle className="text-green-400" /> : <FaCamera className="text-slate-400" />}
							{message}
						</div>

						{/* Buttons */}
						<div className="flex flex-col sm:flex-row gap-3">
							{!capturedDescriptor ? (
								<>
									<button
										onClick={handleCapture}
										disabled={
											!faceDetected ||
											modelsLoading ||
											!cameraReady ||
											processingUpload ||
											!!previewImageUrl ||
											captureCooling
										}
										className="flex-1 flex items-center justify-center gap-2 bg-green-500 hover:bg-green-600 disabled:opacity-40 disabled:cursor-not-allowed py-3 rounded-xl font-medium transition-colors"
									>
										{captureCooling ? (
											<>Wait {captureRemainingSec}s</>
										) : (
											<>
												<FaCamera /> Capture Face
											</>
										)}
									</button>
									<button
										type="button"
										onClick={() => fileInputRef.current?.click()}
										disabled={modelsLoading || !modelsLoaded || processingUpload || !!previewImageUrl}
										className="flex-1 flex items-center justify-center gap-2 bg-slate-600 hover:bg-slate-500 disabled:opacity-40 disabled:cursor-not-allowed py-3 rounded-xl font-medium transition-colors border border-slate-500/50"
									>
										<FaUpload /> Upload Photo
									</button>
									<button onClick={handleReset} className="px-5 py-3 bg-slate-700 hover:bg-slate-600 rounded-xl text-slate-300 transition-colors sm:flex-none">
										Cancel
									</button>
								</>
							) : (
								<>
									<button
										onClick={handleSave}
										disabled={saving}
										className="flex-1 flex items-center justify-center gap-2 bg-blue-500 hover:bg-blue-600 disabled:opacity-40 py-3 rounded-xl font-medium transition-colors"
									>
										{saving ? <FaSpinner className="animate-spin" /> : <FaSave />}
										{saving ? "Saving..." : "Save & Enroll"}
									</button>
									<button onClick={handleRetake} className="px-5 py-3 bg-slate-700 hover:bg-slate-600 rounded-xl text-slate-300 transition-colors flex items-center gap-2">
										<FaRedo className="text-sm" /> Retake
									</button>
								</>
							)}
						</div>
					</div>
				</div>
			)}

			{/* STEP: DONE */}
			{step === "done" && selectedStudent && (
				<div className="max-w-md mx-auto text-center py-10">
					<div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-5">
						<FaCheckCircle className="text-green-400 text-4xl" />
					</div>
					<h3 className="text-2xl font-bold mb-2">Enrollment Complete!</h3>
					<p className="text-slate-400 mb-6">
						<span className="text-white font-medium">{selectedStudent.name}</span>'s face has been successfully enrolled.
						They can now be recognized by the attendance system.
					</p>
					<div className="flex gap-3 justify-center">
						<button onClick={handleReset} className="bg-blue-500 hover:bg-blue-600 px-6 py-3 rounded-xl font-medium transition-colors">
							Enroll Another Student
						</button>
					</div>
				</div>
			)}
		</div>
	);
};

export default FaceEnrollment;
