import express, { Application, Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import studentRoutes from "./routes/studentRoutes";
import attendanceRoutes from "./routes/attendanceRoutes";
import authRoutes from "./routes/authRoutes";
import subjectRoutes from "./routes/subjectRoutes";
import sessionRoutes from "./routes/sessionRoutes";
import adminRoutes from "./routes/adminRoutes";
import timetableRoutes from "./routes/timetableRoutes";

// Load environment variables
dotenv.config();

const app: Application = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI =
	process.env.MONGODB_URI || "mongodb://localhost:27017/attendance_system";

/**
 * Middleware Configuration
 */
app.use(helmet());
app.use(
	cors({
		origin: process.env.CORS_ORIGIN || "http://localhost:3000",
		credentials: true,
	}),
);
app.use(morgan("dev"));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());

/**
 * Database Connection
 */
const connectDatabase = async (): Promise<void> => {
	try {
		await mongoose.connect(MONGODB_URI);
		console.log("✅ MongoDB connected successfully");
	} catch (error) {
		console.error("❌ MongoDB connection error:", error);
		process.exit(1);
	}
};

/**
 * API Routes
 */
app.get("/api/health", (req: Request, res: Response) => {
	res.status(200).json({
		success: true,
		message: "Server is running",
		timestamp: new Date().toISOString(),
	});
});

app.use("/api/auth", authRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/subjects", subjectRoutes);
app.use("/api/sessions", sessionRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/timetable", timetableRoutes);

/**
 * 404 Handler
 */
app.use((req: Request, res: Response) => {
	res.status(404).json({
		success: false,
		message: "Route not found",
	});
});

/**
 * Global Error Handler
 */
interface ErrorWithStatus extends Error {
	status?: number;
}

app.use(
	(err: ErrorWithStatus, req: Request, res: Response, next: NextFunction) => {
		console.error("Error:", err);

		const status = err.status || 500;
		const message = err.message || "Internal server error";

		res.status(status).json({
			success: false,
			error: message,
			...(process.env.NODE_ENV === "development" && { stack: err.stack }),
		});
	},
);

/**
 * Start Server
 */
const startServer = async (): Promise<void> => {
	try {
		await connectDatabase();

		app.listen(PORT, () => {
			console.log(`🚀 Server running on http://localhost:${PORT}`);
			console.log(
				`📊 Environment: ${process.env.NODE_ENV || "development"}`,
			);
		});
	} catch (error) {
		console.error("Failed to start server:", error);
		process.exit(1);
	}
};

// Handle unhandled promise rejections
process.on("unhandledRejection", (err: Error) => {
	console.error("Unhandled Rejection:", err);
	process.exit(1);
});

// Handle uncaught exceptions
process.on("uncaughtException", (err: Error) => {
	console.error("Uncaught Exception:", err);
	process.exit(1);
});

// Start the server
startServer();

export default app;
