import { Response, NextFunction } from 'express';
import Subject from '../models/Subject';
import User from '../models/User';
import { AuthRequest } from '../middleware/auth';

/**
 * Get all subjects
 */
export const getAllSubjects = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const subjects = await Subject.find()
      .populate('teacher', 'name teacherId email department role')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: subjects,
      message: 'Subjects fetched successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get teacher's subjects
 */
export const getTeacherSubjects = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(403).json({
        success: false,
        message: 'Access denied',
      });
      return;
    }
    const query = req.user.role === 'admin' ? {} : { teacher: req.user.id };
    const subjects = await Subject.find(query)
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: subjects,
      message: 'Your subjects fetched successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create a new subject
 */
export const createSubject = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'teacher') {
      res.status(403).json({
        success: false,
        message: 'Only teachers can create subjects',
      });
      return;
    }

    const { code, name, department, description, credits } = req.body;

    if (!code || !name || !department) {
      res.status(400).json({
        success: false,
        message: 'Please provide code, name, and department',
      });
      return;
    }

    // Check if subject code exists
    const existingSubject = await Subject.findOne({ code: code.toUpperCase() });
    if (existingSubject) {
      res.status(409).json({
        success: false,
        message: 'Subject with this code already exists',
      });
      return;
    }

    const subject = await Subject.create({
      code: code.toUpperCase(),
      name,
      department,
      teacher: req.user.id,
      description,
      credits,
    });

    // Add subject to teacher's subjects array
    await User.findByIdAndUpdate(req.user.id, {
      $push: { subjects: subject._id },
    });

    res.status(201).json({
      success: true,
      data: subject,
      message: 'Subject created successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update a subject
 */
export const updateSubject = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;

    const subject = await Subject.findById(id);
    if (!subject) {
      res.status(404).json({
        success: false,
        message: 'Subject not found',
      });
      return;
    }

    // Check if user is the subject teacher
    if (req.user && subject.teacher.toString() !== req.user.id) {
      res.status(403).json({
        success: false,
        message: 'Not authorized to update this subject',
      });
      return;
    }

    const updates = req.body;
    delete updates.teacher; // Prevent teacher change

    const updatedSubject = await Subject.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      data: updatedSubject,
      message: 'Subject updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get a single subject by ID (with enrolled students)
 */
export const getSubjectById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const subject = await Subject.findById(id)
      .populate('teacher', 'name email teacherId department')
      .populate('students', 'name email rollNumber');
    if (!subject) {
      res.status(404).json({
        success: false,
        message: 'Subject not found',
      });
      return;
    }
    // Any authenticated user (teacher, admin) can view a subject (e.g. for Add students)
    res.status(200).json({
      success: true,
      data: subject,
      message: 'Subject fetched successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Add students to a subject
 */
export const addStudentsToSubject = async (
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
    const { studentIds } = req.body as { studentIds: string[] };
    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      res.status(400).json({ success: false, message: 'Provide studentIds array' });
      return;
    }
    const subject = await Subject.findById(id);
    if (!subject) {
      res.status(404).json({ success: false, message: 'Subject not found' });
      return;
    }
    if (req.user.role === 'teacher' && subject.teacher.toString() !== req.user.id) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }
    const existingIds = (subject.students || []).map((s) => s.toString());
    const toAdd = studentIds.filter((sid) => !existingIds.includes(sid));
    if (toAdd.length === 0) {
      res.status(200).json({
        success: true,
        data: subject,
        message: 'All students already in subject',
      });
      return;
    }
    await Subject.findByIdAndUpdate(id, { $addToSet: { students: { $each: toAdd } } });
    const updated = await Subject.findById(id).populate('students', 'name email rollNumber');
    res.status(200).json({
      success: true,
      data: updated,
      message: `Added ${toAdd.length} student(s) to subject`,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Remove a student from a subject
 */
export const removeStudentFromSubject = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user || (req.user.role !== 'teacher' && req.user.role !== 'admin')) {
      res.status(403).json({ success: false, message: 'Access denied' });
      return;
    }
    const { id, studentId } = req.params;
    const subject = await Subject.findById(id);
    if (!subject) {
      res.status(404).json({ success: false, message: 'Subject not found' });
      return;
    }
    if (req.user.role === 'teacher' && subject.teacher.toString() !== req.user.id) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }
    await Subject.findByIdAndUpdate(id, { $pull: { students: studentId } });
    const updated = await Subject.findById(id).populate('students', 'name email rollNumber');
    res.status(200).json({
      success: true,
      data: updated,
      message: 'Student removed from subject',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a subject
 */
export const deleteSubject = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;

    const subject = await Subject.findById(id);
    if (!subject) {
      res.status(404).json({
        success: false,
        message: 'Subject not found',
      });
      return;
    }

    // Check if user is the subject teacher
    if (req.user && subject.teacher.toString() !== req.user.id) {
      res.status(403).json({
        success: false,
        message: 'Not authorized to delete this subject',
      });
      return;
    }

    await Subject.findByIdAndDelete(id);

    // Remove subject from teacher's subjects array
    await User.findByIdAndUpdate(req.user.id, {
      $pull: { subjects: id },
    });

    res.status(200).json({
      success: true,
      message: 'Subject deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};
