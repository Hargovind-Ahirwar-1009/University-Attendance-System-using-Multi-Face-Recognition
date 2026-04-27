import express from 'express';
import User from '../models/User';
import Session from '../models/Session';
import Attendance from '../models/Attendance';
import Subject from '../models/Subject';
import { protect, restrictTo } from '../middleware/auth';
import { AuthRequest } from '../middleware/auth';
import { Response, NextFunction } from 'express';

const router = express.Router();

router.use(protect, restrictTo('admin'));

router.get('/teachers', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const teachers = await User.find({ role: 'teacher' }).select('-password -__v').sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: teachers, message: 'Teachers fetched successfully' });
  } catch (error) {
    next(error);
  }
});

router.delete('/teachers/:id', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const teacher = await User.findOneAndDelete({ _id: req.params.id, role: 'teacher' });
    if (!teacher) {
      res.status(404).json({ success: false, message: 'Teacher not found' });
      return;
    }
    res.status(200).json({ success: true, message: 'Teacher deleted successfully' });
  } catch (error) {
    next(error);
  }
});

router.get('/stats', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setUTCDate(fourteenDaysAgo.getUTCDate() - 14);
    fourteenDaysAgo.setUTCHours(0, 0, 0, 0);

    const [
      totalStudents,
      totalTeachers,
      totalSessions,
      totalAttendance,
      totalSubjects,
      enrolledFaces,
      attendanceByDayAgg,
      sessionsByStatusAgg,
      studentsByDeptAgg,
    ] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'teacher' }),
      Session.countDocuments(),
      Attendance.countDocuments(),
      Subject.countDocuments(),
      User.countDocuments({
        role: 'student',
        'faceDescriptor.0': { $exists: true },
      }),
      Attendance.aggregate([
        { $match: { timestamp: { $gte: fourteenDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Session.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      User.aggregate([
        { $match: { role: 'student' } },
        {
          $group: {
            _id: { $ifNull: ['$department', 'Unspecified'] },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
    ]);

    const dayMap = new Map<string, number>(
      attendanceByDayAgg.map((x: { _id: string; count: number }) => [x._id, x.count]),
    );
    const attendanceTrend: { date: string; count: number; label: string }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() - i);
      d.setUTCHours(12, 0, 0, 0);
      const key = d.toISOString().slice(0, 10);
      attendanceTrend.push({
        date: key,
        count: dayMap.get(key) ?? 0,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      });
    }

    const sessionsByStatus: Record<'scheduled' | 'ongoing' | 'completed' | 'cancelled', number> = {
      scheduled: 0,
      ongoing: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const row of sessionsByStatusAgg as { _id: string; count: number }[]) {
      const k = row._id as keyof typeof sessionsByStatus;
      if (k in sessionsByStatus) sessionsByStatus[k] = row.count;
    }

    const studentsByDepartment = studentsByDeptAgg.map((x: { _id: string; count: number }) => {
      const raw = String(x._id);
      const name = raw.length > 22 ? `${raw.slice(0, 20)}…` : raw;
      return { name, count: x.count };
    });

    res.status(200).json({
      success: true,
      data: {
        totalStudents,
        totalTeachers,
        totalSessions,
        totalAttendance,
        totalSubjects,
        enrolledFaces,
        attendanceTrend,
        sessionsByStatus,
        studentsByDepartment,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
