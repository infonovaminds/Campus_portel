import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { User, IUser } from '../models/Schemas';

const allowedDepartments = ['CSE', 'ECE', 'EEE', 'ME', 'CE', 'ISE'];

const publicUser = (user: IUser) => {
  const { password, otpCode, otpExpires, verificationToken, verificationTokenExpires, passwordResetCode, passwordResetExpires, ...safe } = user as any;
  return safe;
};

const requireSuperAdmin = (req: Request, res: Response): boolean => {
  if ((req as any).user?.role !== 'SUPER_ADMIN') {
    res.status(403).json({ message: 'Only the Super Admin can manage users.' });
    return false;
  }
  return true;
};

export const listUsers = async (req: Request, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const users = await User.find();
    res.json(users.map(publicUser));
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Unable to load users.' });
  }
};

export const createManagedUser = async (req: Request, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  const { name, email, password, role, department, academicYear, semester, studentUSN, employeeId, accountStatus } = req.body;

  try {
    if (!name?.trim() || !email?.trim() || !password || !role) {
      return res.status(400).json({ message: 'Name, email, password, and role are required.' });
    }
    if (!['STUDENT', 'DEPARTMENT_ADMIN'].includes(role)) {
      return res.status(400).json({ message: 'Only student and HOD accounts can be created.' });
    }
    if (!allowedDepartments.includes(department)) {
      return res.status(400).json({ message: 'Select a valid department.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    if (await User.findOne({ email: cleanEmail })) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    if (role === 'STUDENT') {
      if (!studentUSN?.trim() || !semester) {
        return res.status(400).json({ message: 'USN and semester are required for students.' });
      }
      const users = await User.find();
      if (users.some((u: any) => u.studentUSN?.toLowerCase() === studentUSN.trim().toLowerCase())) {
        return res.status(409).json({ message: 'An account with this USN already exists.' });
      }
    } else {
      if (!employeeId?.trim()) {
        return res.status(400).json({ message: 'Employee ID is required for HOD accounts.' });
      }
      const users = await User.find();
      if (users.some((u: any) => u.employeeId?.toLowerCase() === employeeId.trim().toLowerCase())) {
        return res.status(409).json({ message: 'An account with this employee ID already exists.' });
      }
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const created = await User.create({
      _id: `${role === 'STUDENT' ? 'student' : 'hod'}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      name: name.trim(),
      email: cleanEmail,
      password: hashedPassword,
      role,
      department,
      academicYear: role === 'STUDENT' ? (academicYear || null) : null,
      semester: role === 'STUDENT' ? String(semester) : null,
      studentUSN: role === 'STUDENT' ? studentUSN.trim().toUpperCase() : null,
      employeeId: role === 'DEPARTMENT_ADMIN' ? employeeId.trim().toUpperCase() : null,
      accountStatus: accountStatus === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      mustChangePassword: true,
      isVerified: true,
      profileImage: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name.trim())}`,
      clubs: []
    });

    res.status(201).json(publicUser(created));
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Unable to create user.' });
  }
};

export const updateManagedUser = async (req: Request, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  const { id } = req.params;
  try {
    const existing = await User.findById(id);
    if (!existing) return res.status(404).json({ message: 'User not found.' });

    const updates: any = {};
    if (req.body.name?.trim()) updates.name = req.body.name.trim();
    if (req.body.email?.trim()) {
      const email = req.body.email.toLowerCase().trim();
      const duplicate = await User.findOne({ email });
      if (duplicate && duplicate._id !== existing._id) return res.status(409).json({ message: 'An account with this email already exists.' });
      updates.email = email;
    }
    if (req.body.department) {
      if (!allowedDepartments.includes(req.body.department)) return res.status(400).json({ message: 'Select a valid department.' });
      updates.department = req.body.department;
    }
    if (req.body.role) {
      if (!['STUDENT', 'DEPARTMENT_ADMIN'].includes(req.body.role)) return res.status(400).json({ message: 'Invalid role.' });
      updates.role = req.body.role;
    }
    if (req.body.academicYear !== undefined) updates.academicYear = req.body.academicYear;
    if (req.body.semester !== undefined) updates.semester = String(req.body.semester);
    if (req.body.studentUSN !== undefined) updates.studentUSN = req.body.studentUSN ? req.body.studentUSN.trim().toUpperCase() : null;
    if (req.body.employeeId !== undefined) updates.employeeId = req.body.employeeId ? req.body.employeeId.trim().toUpperCase() : null;
    if (req.body.accountStatus) {
      if (!['ACTIVE', 'INACTIVE'].includes(req.body.accountStatus)) return res.status(400).json({ message: 'Invalid account status.' });
      updates.accountStatus = req.body.accountStatus;
    }

    updates.sessionVersion = ((existing as any).sessionVersion || 0) + 1;
    const updated = await User.findByIdAndUpdate(id, updates);
    res.json(publicUser(updated || existing));
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Unable to update user.' });
  }
};

export const resetManagedPassword = async (req: Request, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  const { password } = req.body;
  if (!password) return res.status(400).json({ message: 'A new password is required.' });
  try {
    const existing = await User.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'User not found.' });
    const hashedPassword = await bcrypt.hash(password, 10);
    await User.findByIdAndUpdate(req.params.id, {
      password: hashedPassword,
      mustChangePassword: true,
      sessionVersion: ((existing as any).sessionVersion || 0) + 1
    });
    res.json({ message: 'Password reset successfully. The user must change it on next login.' });
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Unable to reset password.' });
  }
};

export const deleteManagedUser = async (req: Request, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const existing = await User.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'User not found.' });
    if (existing.role === 'SUPER_ADMIN') {
      const admins = await User.find({ role: 'SUPER_ADMIN', accountStatus: 'ACTIVE' });
      if (admins.length <= 1) return res.status(400).json({ message: 'The last active Super Admin cannot be deleted.' });
    }
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'User deleted successfully.' });
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Unable to delete user.' });
  }
};
