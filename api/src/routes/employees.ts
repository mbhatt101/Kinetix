import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, requirePermission } from '../middleware/auth';

const router = Router();

const createEmployeeSchema = z.object({
  employeeCode: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  password: z.string().min(6).default('Password123!'),
  roleId: z.string().min(1),
  department: z.string().trim().min(1).max(80).default('General'),
  managerId: z.string().nullable().optional(),
});

const updateEmployeeSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  roleId: z.string().min(1).optional(),
  department: z.string().trim().min(1).max(80).optional(),
  managerId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

router.get('/', authenticate, async (req, res) => {
  const canManage = req.user!.permissions.includes('canManageEmployees');
  const canViewAll = req.user!.permissions.includes('canViewAllReports');
  const canApprove = req.user!.permissions.includes('canApproveLeaves');

  if (!canManage && !canViewAll && !canApprove) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const users = await prisma.user.findMany({
    where: !canManage && !canViewAll ? { managerId: req.user!.id } : undefined,
    orderBy: { name: 'asc' },
    select: {
      id: true,
      employeeCode: true,
      name: true,
      email: true,
      department: true,
      roleId: true,
      managerId: true,
      isActive: true,
      createdAt: true,
      role: { select: { id: true, name: true } },
      manager: { select: { id: true, name: true } },
    },
  });

  res.json({ employees: users });
});

router.post('/', authenticate, requirePermission('canManageEmployees'), async (req, res) => {
  const parsed = createEmployeeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid employee payload', details: parsed.error.flatten() });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { employeeCode: parsed.data.employeeCode }] },
  });
  if (existing) {
    res.status(409).json({ error: 'Email or employee code already exists' });
    return;
  }

  const role = await prisma.role.findUnique({ where: { id: parsed.data.roleId } });
  if (!role) {
    res.status(400).json({ error: 'Selected role does not exist' });
    return;
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const currentYear = new Date().getFullYear();

  const employee = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        employeeCode: parsed.data.employeeCode,
        name: parsed.data.name,
        email,
        passwordHash,
        roleId: role.id,
        department: parsed.data.department,
        managerId: parsed.data.managerId ?? null,
        mustChangePassword: true,
      },
      select: {
        id: true,
        employeeCode: true,
        name: true,
        email: true,
        department: true,
        roleId: true,
        managerId: true,
        isActive: true,
        role: { select: { id: true, name: true } },
        manager: { select: { id: true, name: true } },
      },
    });

    const activeLeaveTypes = await tx.leaveType.findMany({ where: { isActive: true } });
    for (const lt of activeLeaveTypes) {
      await tx.leaveBalance.create({
        data: {
          userId: created.id,
          leaveTypeId: lt.id,
          year: currentYear,
          allocatedDays: lt.defaultAnnualDays,
          usedDays: 0,
        },
      });
    }

    return created;
  });

  res.status(201).json({ employee });
});

router.patch('/:id', authenticate, requirePermission('canManageEmployees'), async (req, res) => {
  const parsed = updateEmployeeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid employee update', details: parsed.error.flatten() });
    return;
  }

  const existing = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    res.status(404).json({ error: 'Employee not found' });
    return;
  }

  if (parsed.data.roleId) {
    const role = await prisma.role.findUnique({ where: { id: parsed.data.roleId } });
    if (!role) {
      res.status(400).json({ error: 'Selected role does not exist' });
      return;
    }
  }

  const employee = await prisma.user.update({
    where: { id: existing.id },
    data: parsed.data,
    select: {
      id: true,
      employeeCode: true,
      name: true,
      email: true,
      department: true,
      roleId: true,
      managerId: true,
      isActive: true,
      role: { select: { id: true, name: true } },
      manager: { select: { id: true, name: true } },
    },
  });

  res.json({ employee });
});

export default router;
