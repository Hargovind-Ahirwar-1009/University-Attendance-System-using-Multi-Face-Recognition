import { Response, NextFunction } from 'express';
import Session from '../models/Session';
import Subject from '../models/Subject';
import Attendance from '../models/Attendance';
import { AuthRequest } from '../middleware/auth';

/**
 * Create a new session
 */
export const createSession = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'teacher') {
      res.status(403).json({
        success: false,
        message: 'Only teachers can create sessions',
      });
      return;
    }

    const { subject, date, startTime, endTime, room, notes, sessionType } = req.body;

    if (!subject || !date || !startTime || !endTime) {
      res.status(400).json({
        success: false,
        message: 'Please provide subject, date, start time, and end time',
      });
      return;
    }
    const type = sessionType === 'timetable' ? 'timetable' : 'extra';

    // Verify subject belongs to teacher
    const subjectDoc = await Subject.findById(subject);
    if (!subjectDoc) {
      res.status(404).json({
        success: false,
        message: 'Subject not found',
      });
      return;
    }

    if (subjectDoc.teacher.toString() !== req.user.id) {
      res.status(403).json({
        success: false,
        message: 'You can only create sessions for your own subjects',
      });
      return;
    }

    const session = await Session.create({
      subject,
      teacher: req.user.id,
      date,
      startTime,
      endTime,
      room,
      notes,
      sessionType: type,
      status: 'scheduled',
    });

    res.status(201).json({
      success: true,
      data: session,
      message: 'Session created successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all sessions for a teacher
 */
export const getTeacherSessions = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'teacher') {
      res.status(403).json({
        success: false,
        message: 'Access denied',
      });
      return;
    }

    const sessions = await Session.find({ teacher: req.user.id })
      .populate('subject', 'name code')
      .sort({ date: -1 });

    res.status(200).json({
      success: true,
      data: sessions,
      message: 'Sessions fetched successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get sessions by subject
 */
export const getSubjectSessions = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { subjectId } = req.params;

    const sessions = await Session.find({ subject: subjectId })
      .populate('subject', 'name code')
      .sort({ date: -1 });

    res.status(200).json({
      success: true,
      data: sessions,
      message: 'Subject sessions fetched successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get today's sessions for teacher
 */
export const getTodaySessions = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'teacher') {
      res.status(403).json({
        success: false,
        message: 'Access denied',
      });
      return;
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const sessions = await Session.find({
      teacher: req.user.id,
      date: {
        $gte: startOfDay,
        $lte: endOfDay,
      },
    })
      .populate('subject', 'name code')
      .sort({ startTime: 1 });

    res.status(200).json({
      success: true,
      data: sessions,
      message: "Today's sessions fetched successfully",
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Start a session
 */
export const startSession = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;

    const session = await Session.findById(id);
    if (!session) {
      res.status(404).json({
        success: false,
        message: 'Session not found',
      });
      return;
    }

    // Check if user is the session teacher
    if (req.user && session.teacher.toString() !== req.user.id) {
      res.status(403).json({
        success: false,
        message: 'Not authorized',
      });
      return;
    }

    session.status = 'ongoing';
    await session.save();

    res.status(200).json({
      success: true,
      data: session,
      message: 'Session started successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * End a session
 */
export const endSession = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;

    const session = await Session.findById(id);
    if (!session) {
      res.status(404).json({
        success: false,
        message: 'Session not found',
      });
      return;
    }

    // Check if user is the session teacher
    if (req.user && session.teacher.toString() !== req.user.id) {
      res.status(403).json({
        success: false,
        message: 'Not authorized',
      });
      return;
    }

    // Count attendance
    const attendanceCount = await Attendance.countDocuments({ session: id });
    
    session.status = 'completed';
    session.presentStudents = attendanceCount;
    await session.save();

    res.status(200).json({
      success: true,
      data: session,
      message: 'Session ended successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get a single session by ID
 */
export const getSessionById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;

    const session = await Session.findById(id).populate('subject', 'name code');
    if (!session) {
      res.status(404).json({
        success: false,
        message: 'Session not found',
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: session,
      message: 'Session fetched successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get session attendance (present students) and enrolled count for "X out of Y present"
 */
export const getSessionAttendance = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;

    const session = await Session.findById(id).select('subject');
    let enrolledCount = 0;
    if (session?.subject) {
      const sub = await Subject.findById(session.subject).select('students');
      enrolledCount = sub?.students?.length ?? 0;
    }

    const attendance = await Attendance.find({ session: id })
      .populate('student', 'name rollNumber email')
      .sort({ timestamp: -1 });

    res.status(200).json({
      success: true,
      data: {
        list: attendance,
        enrolledCount,
        presentCount: attendance.length,
      },
      message: 'Session attendance fetched successfully',
    });
  } catch (error) {
    next(error);
  }
};
