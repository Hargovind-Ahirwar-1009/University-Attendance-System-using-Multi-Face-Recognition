import mongoose, { Schema, Document } from "mongoose";

/**
 * Attendance Interface
 */
export interface IAttendance extends Document {
	student: mongoose.Types.ObjectId;
	studentId: string;
	name: string;
	subject?: mongoose.Types.ObjectId;
	session?: mongoose.Types.ObjectId;
	timestamp: Date;
	confidence: number;
	createdAt: Date;
}

/**
 * Attendance Schema
 */
const AttendanceSchema: Schema = new Schema(
	{
		student: {
			type: Schema.Types.ObjectId,
			ref: "User",
			required: true,
		},
		studentId: {
			type: String,
			required: true,
		},
		name: {
			type: String,
			required: true,
		},
		subject: {
			type: Schema.Types.ObjectId,
			ref: "Subject",
		},
		session: {
			type: Schema.Types.ObjectId,
			ref: "Session",
		},
		timestamp: {
			type: Date,
			default: Date.now,
			required: true,
		},
		confidence: {
			type: Number,
			required: true,
			min: 0,
			max: 100,
		},
	},
	{
		timestamps: true,
	},
);

// Indexes
AttendanceSchema.index({ student: 1, timestamp: -1 });
AttendanceSchema.index({ timestamp: -1 });
AttendanceSchema.index({ studentId: 1 });
AttendanceSchema.index({ session: 1 });
AttendanceSchema.index({ subject: 1 });

// Compound index to prevent duplicate attendance within a session
AttendanceSchema.index({ student: 1, session: 1 }, { unique: true, sparse: true });

export default mongoose.model<IAttendance>("Attendance", AttendanceSchema);
