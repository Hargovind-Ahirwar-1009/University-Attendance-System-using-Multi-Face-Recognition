import { Request, Response, NextFunction } from 'express';
import User from '../models/User';
import { sendTokenResponse } from '../utils/auth';
import { AuthRequest } from '../middleware/auth';

/**
 * Register a new teacher. Stored in the User collection only (role: 'teacher' or 'admin').
 * There is no separate teachers table.
 */
export const registerTeacher = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { name, email, password, phone, department } = req.body;

    if (!name || !email || !password || !department) {
      res.status(400).json({
        success: false,
        message: 'Please provide all required fields',
      });
      return;
    }

    const existing = await User.findOne({ email });
    if (existing) {
      res.status(409).json({
        success: false,
        message: 'A user with this email already exists',
      });
      return;
    }

    const isAdmin = req.body.isAdmin === true;
    const user = await User.create({
      name,
      email,
      password,
      phone,
      department,
      role: isAdmin ? 'admin' : 'teacher',
    });

    sendTokenResponse(user, 201, res, user.role === 'admin' ? 'admin' : 'teacher');
  } catch (error) {
    next(error);
  }
};

/**
 * Register a new student. Stored in the User collection only (role: 'student').
 * There is no separate students table.
 */
export const registerStudent = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { rollNumber, name, email, password, phone, semester, enrollmentYear } = req.body;

    if (!rollNumber || !name || !email || !password || !semester || !enrollmentYear) {
      res.status(400).json({
        success: false,
        message: 'Please provide all required fields',
      });
      return;
    }

    const existing = await User.findOne({
      $or: [{ email }, { rollNumber: (rollNumber as string).toUpperCase() }],
    });
    if (existing) {
      res.status(409).json({
        success: false,
        message: 'A user with this email or roll number already exists',
      });
      return;
    }

    const user = await User.create({
      rollNumber: (rollNumber as string).toUpperCase(),
      name,
      email,
      password,
      phone,
      semester,
      enrollmentYear,
      role: 'student',
    });

    sendTokenResponse(user, 201, res, 'student');
  } catch (error) {
    next(error);
  }
};

/**
 * Login — single User table, role from user.role
 */
export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({
        success: false,
        message: 'Please provide email and password',
      });
      return;
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
      return;
    }

    const valid = await user.comparePassword(password);
    if (!valid) {
      res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
      return;
    }

    const tokenRole = user.role === 'admin' ? 'admin' : user.role === 'teacher' ? 'teacher' : 'student';
    sendTokenResponse(user, 200, res, tokenRole);
  } catch (error) {
    next(error);
  }
};

/**
 * Get current logged-in user from User table
 */
export const getMe = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      res.status(404).json({
        success: false,
        message: 'User not found',
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: {
        ...user.toObject(),
        role: req.user.role,
      },
      message: 'User data fetched successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.cookie('token', 'none', {
      expires: new Date(Date.now() + 10 * 1000),
      httpOnly: true,
    });

    res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    next(error);
  }
};
