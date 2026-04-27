import mongoose, { Schema, Document } from 'mongoose';

/**
 * Timetable slot: recurring weekly slot for a subject
 */
export interface ITimetable extends Document {
  subject: mongoose.Types.ObjectId;
  teacher: mongoose.Types.ObjectId;
  dayOfWeek: number; // 0 = Sunday, 1 = Monday, ... 6 = Saturday
  startTime: string;
  endTime: string;
  room?: string;
  createdAt: Date;
  updatedAt: Date;
}

const TimetableSchema: Schema = new Schema(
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
    dayOfWeek: {
      type: Number,
      required: true,
      min: 0,
      max: 6,
    },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    room: { type: String, trim: true },
  },
  { timestamps: true }
);

TimetableSchema.index({ teacher: 1, dayOfWeek: 1 });

export default mongoose.model<ITimetable>('Timetable', TimetableSchema);
