import express from 'express';
import {
  createSlot,
  getMyTimetable,
  getStudentTimetable,
  updateSlot,
  deleteSlot,
} from '../controllers/timetableController';
import { protect, restrictTo } from '../middleware/auth';

const router = express.Router();

router.post('/', protect, restrictTo('teacher', 'admin'), createSlot);
router.get('/my', protect, restrictTo('teacher', 'admin'), getMyTimetable);
router.get('/student', protect, restrictTo('student'), getStudentTimetable);
router.put('/:id', protect, restrictTo('teacher', 'admin'), updateSlot);
router.delete('/:id', protect, restrictTo('teacher', 'admin'), deleteSlot);

export default router;
