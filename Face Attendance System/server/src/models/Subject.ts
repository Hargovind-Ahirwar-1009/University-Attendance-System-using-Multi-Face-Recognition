import mongoose, { Schema, Document } from 'mongoose';

/**
 * Subject Interface
 */
export interface ISubject extends Document {
  code: string;
  name: string;
  department: string;
  teacher: mongoose.Types.ObjectId;
  /** Students enrolled in this subject; only they can mark attendance for it */
  students: mongoose.Types.ObjectId[];
  description?: string;
  credits?: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Subject Schema
 */
const SubjectSchema: Schema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    department: {
      type: String,
      required: true,
      trim: true,
    },
    teacher: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    students: [{
      type: Schema.Types.ObjectId,
      ref: 'User',
    }],
    description: {
      type: String,
      trim: true,
    },
    credits: {
      type: Number,
      min: 1,
      max: 10,
      default: 3,
    },
  },
  {
    timestamps: true,
  }
);

// Note: unique: true on code already creates an index; teacher index for lookups
SubjectSchema.index({ teacher: 1 });

export default mongoose.model<ISubject>('Subject', SubjectSchema);
