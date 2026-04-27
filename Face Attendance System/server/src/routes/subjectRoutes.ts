import express from 'express';
import {
  getAllSubjects,
  getTeacherSubjects,
  getSubjectById,
  createSubject,
  updateSubject,
  deleteSubject,
  addStudentsToSubject,
  removeStudentFromSubject,
} from '../controllers/subjectController';
import { protect, restrictTo } from '../middleware/auth';

const router = express.Router();

router.get('/', protect, getAllSubjects);
router.get('/my-subjects', protect, restrictTo('teacher', 'admin'), getTeacherSubjects);
router.get('/:id', protect, getSubjectById);
router.post('/', protect, restrictTo('teacher', 'admin'), createSubject);
router.put('/:id', protect, restrictTo('teacher', 'admin'), updateSubject);
router.put('/:id/students', protect, restrictTo('teacher', 'admin'), addStudentsToSubject);
router.delete('/:id/students/:studentId', protect, restrictTo('teacher', 'admin'), removeStudentFromSubject);
router.delete('/:id', protect, restrictTo('teacher', 'admin'), deleteSubject);

export default router;
