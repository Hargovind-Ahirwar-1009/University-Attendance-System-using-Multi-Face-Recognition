import { Response } from 'express';
import jwt from 'jsonwebtoken';

/**
 * Generate JWT token
 */
export const generateToken = (id: string, role: 'teacher' | 'student' | 'admin'): string => {
  return jwt.sign(
    { id, role },
    process.env.JWT_SECRET!,
    {
      expiresIn: process.env.JWT_EXPIRE || '7d',
    }
  );
};

/**
 * Send token response with cookie
 */
export const sendTokenResponse = (
  user: any,
  statusCode: number,
  res: Response,
  role: 'teacher' | 'student' | 'admin'
): void => {
  const token = generateToken(user._id.toString(), role);

  const cookieOptions = {
    expires: new Date(
      Date.now() + (parseInt(process.env.COOKIE_EXPIRE || '7') * 24 * 60 * 60 * 1000)
    ),
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
  };

  res
    .status(statusCode)
    .cookie('token', token, cookieOptions)
    .json({
      success: true,
      token,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role,
        ...(role === 'teacher' || role === 'admin'
          ? { teacherId: user.teacherId, department: user.department }
          : { rollNumber: user.rollNumber, semester: user.semester }),
      },
      message: 'Authentication successful',
    });
};
