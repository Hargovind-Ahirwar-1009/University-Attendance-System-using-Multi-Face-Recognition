import mongoose, { Schema, Document } from 'mongoose';

/**
 * Session Interface (Class instance for attendance)
 */
export interface ISession extends Document {
  subject: mongoose.Types.ObjectId;
  teacher: mongoose.Types.ObjectId;
  date: Date;
  startTime: string;
  endTime: string;
  room?: string;
  status: 'scheduled' | 'ongoing' | 'completed' | 'cancelled';
  sessionType?: 'timetable' | 'extra';
  totalStudents?: number;
  presentStudents?: number;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Session Schema
 */
const SessionSchema: Schema = new Schema(
  {
    subject: {
      type: Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
    },
    teacher: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    startTime: {
      type: String,
      required: true,
    },
    endTime: {
      type: String,
      required: true,
    },
    room: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ['scheduled', 'ongoing', 'completed', 'cancelled'],
      default: 'scheduled',
    },
    sessionType: {
      type: String,
      enum: ['timetable', 'extra'],
      default: 'extra',
    },
    totalStudents: {
      type: Number,
      default: 0,
    },
    presentStudents: {
      type: Number,
      default: 0,
    },
    notes: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
SessionSchema.index({ subject: 1, date: -1 });
SessionSchema.index({ teacher: 1, date: -1 });
SessionSchema.index({ status: 1 });

export default mongoose.model<ISession>('Session', SessionSchema);
