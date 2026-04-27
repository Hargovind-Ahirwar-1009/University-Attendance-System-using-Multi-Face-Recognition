import { Response, NextFunction } from 'express';
import Timetable from '../models/Timetable';
import Subject from '../models/Subject';
import { AuthRequest } from '../middleware/auth';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Teacher: create a timetable slot
 */
export const createSlot = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || (req.user.role !== 'teacher' && req.user.role !== 'admin')) {
      res.status(403).json({ success: false, message: 'Access denied' });
      return;
    }
    const { subject, dayOfWeek, startTime, endTime, room } = req.body;
    if (!subject || dayOfWeek === undefined || !startTime || !endTime) {
      res.status(400).json({
        success: false,
        message: 'Provide subject, dayOfWeek (0-6), startTime, endTime',
      });
      return;
    }
    const day = Number(dayOfWeek);
    if (day < 0 || day > 6) {
      res.status(400).json({ success: false, message: 'dayOfWeek must be 0-6' });
      return;
    }
    const sub = await Subject.findById(subject);
    if (!sub) {
      res.status(404).json({ success: false, message: 'Subject not found' });
      return;
    }
    if (req.user.role === 'teacher' && sub.teacher.toString() !== req.user.id) {
      res.status(403).json({ success: false, message: 'Not your subject' });
      return;
    }
    const slot = await Timetable.create({
      subject,
      teacher: sub.teacher,
      dayOfWeek: day,
      startTime,
      endTime,
      room,
    });
    const populated = await Timetable.findById(slot._id)
      .populate('subject', 'name code')
      .populate('teacher', 'name');
    res.status(201).json({
      success: true,
      data: populated,
      message: 'Timetable slot created',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Teacher: get my timetable (all slots)
 */
export const getMyTimetable = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || (req.user.role !== 'teacher' && req.user.role !== 'admin')) {
      res.status(403).json({ success: false, message: 'Access denied' });
      return;
    }
    const slots = await Timetable.find({ teacher: req.user.id })
      .populate('subject', 'name code')
      .sort({ dayOfWeek: 1, startTime: 1 });
    res.status(200).json({
      success: true,
      data: slots,
      message: 'Timetable fetched',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Student: get timetable for subjects I'm enrolled in
 */
export const getStudentTimetable = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'student') {
      res.status(403).json({ success: false, message: 'Access denied' });
      return;
    }
    const subjects = await Subject.find({ students: req.user.id }).select('_id');
    const subjectIds = subjects.map((s) => s._id);
    const slots = await Timetable.find({ subject: { $in: subjectIds } })
      .populate('subject', 'name code')
      .populate('teacher', 'name')
      .sort({ dayOfWeek: 1, startTime: 1 });
    res.status(200).json({
      success: true,
      data: slots,
      message: 'Timetable fetched',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update a slot
 */
export const updateSlot = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || (req.user.role !== 'teacher' && req.user.role !== 'admin')) {
      res.status(403).json({ success: false, message: 'Access denied' });
      return;
    }
    const { id } = req.params;
    const slot = await Timetable.findById(id);
    if (!slot) {
      res.status(404).json({ success: false, message: 'Slot not found' });
      return;
    }
    if (req.user.role === 'teacher' && slot.teacher.toString() !== req.user.id) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }
    const { dayOfWeek, startTime, endTime, room } = req.body;
    if (dayOfWeek !== undefined) slot.dayOfWeek = Number(dayOfWeek);
    if (startTime) slot.startTime = startTime;
    if (endTime) slot.endTime = endTime;
    if (room !== undefined) slot.room = room;
    await slot.save();
    const populated = await Timetable.findById(slot._id)
      .populate('subject', 'name code')
      .populate('teacher', 'name');
    res.status(200).json({
      success: true,
      data: populated,
      message: 'Slot updated',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a slot
 */
export const deleteSlot = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || (req.user.role !== 'teacher' && req.user.role !== 'admin')) {
      res.status(403).json({ success: false, message: 'Access denied' });
      return;
    }
    const { id } = req.params;
    const slot = await Timetable.findById(id);
    if (!slot) {
      res.status(404).json({ success: false, message: 'Slot not found' });
      return;
    }
    if (req.user.role === 'teacher' && slot.teacher.toString() !== req.user.id) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }
    await Timetable.findByIdAndDelete(id);
    res.status(200).json({ success: true, message: 'Slot deleted' });
  } catch (error) {
    next(error);
  }
};

export { DAYS };
