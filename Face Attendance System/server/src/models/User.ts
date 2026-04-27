import mongoose, { Schema, Document } from 'mongoose';
import bcrypt from 'bcryptjs';

/**
 * Single User table for all auth and user management.
 * No separate student, teacher, or admin collections — role is stored here.
 */
export type UserRole = 'student' | 'teacher' | 'admin';

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  phone?: string;
  photo?: string;
  // teacher / admin
  teacherId?: string;
  department?: string;
  subjects?: mongoose.Types.ObjectId[];
  // student
  rollNumber?: string;
  semester?: number;
  enrollmentYear?: number;
  faceDescriptor?: number[];
  department?: string; // optional for student
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const UserSchema: Schema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
      select: false,
    },
    role: {
      type: String,
      enum: ['student', 'teacher', 'admin'],
      required: true,
    },
    phone: { type: String, trim: true },
    photo: { type: String, default: null },
    teacherId: { type: String, trim: true, sparse: true },
    department: { type: String, trim: true },
    subjects: [{ type: Schema.Types.ObjectId, ref: 'Subject' }],
    rollNumber: { type: String, trim: true, uppercase: true, sparse: true },
    semester: { type: Number, min: 1, max: 12 },
    enrollmentYear: { type: Number, min: 2000, max: 2100 },
    faceDescriptor: {
      type: [Number],
      validate: {
        validator: function (v: number[] | undefined) {
          if (v == null || v.length === 0) return true;
          return v.length === 128;
        },
        message: 'Face descriptor must be 128-dimensional when provided',
      },
    },
  },
  { timestamps: true }
);

UserSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

UserSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

export default mongoose.model<IUser>('User', UserSchema);
