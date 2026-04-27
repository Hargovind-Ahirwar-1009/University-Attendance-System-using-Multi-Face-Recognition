import express from 'express';
import {
  createSession,
  getTeacherSessions,
  getSubjectSessions,
  getTodaySessions,
  getSessionById,
  startSession,
  endSession,
  getSessionAttendance,
} from '../controllers/sessionController';
import { protect, restrictTo } from '../middleware/auth';

const router = express.Router();

router.post('/', protect, restrictTo('teacher'), createSession);
router.get('/my-sessions', protect, restrictTo('teacher'), getTeacherSessions);
router.get('/today', protect, restrictTo('teacher', 'admin'), getTodaySessions);
router.get('/subject/:subjectId', protect, getSubjectSessions);
router.get('/:id', protect, getSessionById);
router.put('/:id/start', protect, restrictTo('teacher'), startSession);
router.put('/:id/end', protect, restrictTo('teacher'), endSession);
router.get('/:id/attendance', protect, getSessionAttendance);

export default router;
